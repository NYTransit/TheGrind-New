#!/usr/bin/env tsx

import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import { items } from "../shared/schema.js";
import { sql, eq, and, inArray, notInArray, isNotNull } from "drizzle-orm";
import dotenv from "dotenv";
import crypto from "crypto";

dotenv.config();

interface Config {
  scope: 'global' | 'by_bank' | 'by_section' | 'by_bank_and_section';
  scope_fields: string[];
  include_only_bank?: string;
  exclude_ids: string[];
  tolerance_pct: number;
  seed: number;
  batch_size: number;
  mode: 'dry_run' | 'apply';
}

interface ScopeGroup {
  key: Record<string, string>;
  keyString: string;
  questions: any[];
}

interface Distribution {
  A: number;
  B: number;
  C: number;
  D: number;
  total: number;
}

interface Targets {
  A: number;
  B: number;
  C: number;
  D: number;
}

interface SwapPlan {
  id: string;
  fromLetter: string;
  toLetter: string;
  correctText: string;
  reason: string;
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

// Parse CLI arguments or use defaults
function parseConfig(): Config {
  const args = process.argv.slice(2);
  const config: Config = {
    scope: 'global',
    scope_fields: [],
    exclude_ids: [],
    tolerance_pct: 2,
    seed: 42,
    batch_size: 200,
    mode: 'dry_run'
  };

  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, '');
    const value = args[i + 1];
    
    switch (key) {
      case 'scope':
        config.scope = value as any;
        break;
      case 'include_only_bank':
        config.include_only_bank = value;
        break;
      case 'exclude_ids':
        config.exclude_ids = value.split(',').map(id => id.trim());
        break;
      case 'tolerance_pct':
        config.tolerance_pct = parseInt(value);
        break;
      case 'seed':
        config.seed = parseInt(value);
        break;
      case 'batch_size':
        config.batch_size = parseInt(value);
        break;
      case 'mode':
        config.mode = value as any;
        break;
    }
  }

  // Set scope_fields based on scope
  switch (config.scope) {
    case 'by_bank':
      config.scope_fields = ['bank'];
      break;
    case 'by_section':
      config.scope_fields = ['section'];
      break;
    case 'by_bank_and_section':
      config.scope_fields = ['bank', 'section'];
      break;
    default:
      config.scope_fields = [];
  }

  return config;
}

// Create deterministic order key
function createOrderKey(id: string, seed: number): string {
  return crypto.createHash('md5').update(`${id}:${seed}`).digest('hex');
}

// Check if question should be excluded
function shouldExclude(question: any): { exclude: boolean; reason?: string } {
  // Check for letter references in stem or explanation
  const stemText = (question.stemHtml || '').toLowerCase();
  const explanationText = (question.explanationHtml || '').toLowerCase();
  
  const letterPatterns = [
    /choose\s+[abcd]/i,
    /select\s+[abcd]/i,
    /option\s+[abcd]/i,
    /answer\s+[abcd]/i,
    /choice\s+[abcd]/i,
    /as\s+shown\s+in\s+choice\s+[abcd]/i,
    /\b[abcd]\s+is\s+correct/i,
    /\b[abcd]\)\s*is/i
  ];

  for (const pattern of letterPatterns) {
    if (pattern.test(stemText) || pattern.test(explanationText)) {
      return { exclude: true, reason: 'contains_letter_references' };
    }
  }

  // Check for special choice patterns
  const choices = [
    question.choiceA || '',
    question.choiceB || '',
    question.choiceC || '',
    question.choiceD || ''
  ];

  const specialPatterns = [
    /all\s+of\s+the\s+above/i,
    /none\s+of\s+the\s+above/i,
    /both\s+[abcd]\s+and\s+[abcd]/i,
    /neither\s+[abcd]\s+nor\s+[abcd]/i
  ];

  for (const choice of choices) {
    for (const pattern of specialPatterns) {
      if (pattern.test(choice)) {
        return { exclude: true, reason: 'special_choice_pattern' };
      }
    }
  }

  // Check for empty choices
  for (const choice of choices) {
    if (!choice || choice.trim() === '') {
      return { exclude: true, reason: 'empty_choice' };
    }
  }

  return { exclude: false };
}

// Calculate current distribution
function calculateDistribution(questions: any[]): Distribution {
  const dist = { A: 0, B: 0, C: 0, D: 0, total: 0 };
  
  for (const q of questions) {
    const choice = q.correctChoice;
    if (choice in dist) {
      dist[choice as keyof Distribution]++;
      dist.total++;
    }
  }
  
  return dist;
}

// Calculate target distribution
function calculateTargets(total: number): Targets {
  const baseTarget = Math.floor(total / 4);
  const remainder = total % 4;
  
  return {
    A: baseTarget + (remainder >= 1 ? 1 : 0),
    B: baseTarget + (remainder >= 2 ? 1 : 0),
    C: baseTarget + (remainder >= 3 ? 1 : 0),
    D: baseTarget
  };
}

// Check if distribution is within tolerance
function isWithinTolerance(current: Distribution, targets: Targets, tolerancePct: number): boolean {
  const letters: (keyof Distribution)[] = ['A', 'B', 'C', 'D'];
  const toleranceCount = Math.ceil((current.total / 4) * (tolerancePct / 100));
  
  for (const letter of letters) {
    const diff = Math.abs(current[letter] - targets[letter]);
    if (diff > toleranceCount) {
      return false;
    }
  }
  
  return true;
}

// Get eligible questions for a scope group
async function getEligibleQuestions(config: Config, scopeKey?: Record<string, string>): Promise<any[]> {
  let whereConditions = [
    isNotNull(items.stemHtml),
    eq(items.active, true)
  ];

  // Add scope conditions
  if (scopeKey) {
    for (const [field, value] of Object.entries(scopeKey)) {
      if (field === 'bank') {
        whereConditions.push(eq(items.bank, value));
      } else if (field === 'section') {
        whereConditions.push(eq(items.section, value));
      }
    }
  }

  // Add bank filter
  if (config.include_only_bank) {
    whereConditions.push(eq(items.bank, config.include_only_bank));
  }

  // Add exclude IDs
  if (config.exclude_ids.length > 0) {
    whereConditions.push(notInArray(items.id, config.exclude_ids));
  }

  const questions = await db
    .select()
    .from(items)
    .where(and(...whereConditions));

  // Filter out excluded questions
  const eligible = questions.filter(q => !shouldExclude(q).exclude);

  // Sort deterministically
  eligible.sort((a, b) => {
    const orderA = createOrderKey(a.id, config.seed);
    const orderB = createOrderKey(b.id, config.seed);
    return orderA.localeCompare(orderB);
  });

  return eligible;
}

// Create scope groups
async function createScopeGroups(config: Config): Promise<ScopeGroup[]> {
  if (config.scope === 'global') {
    const questions = await getEligibleQuestions(config);
    return [{
      key: {},
      keyString: 'global',
      questions
    }];
  }

  // Get all unique scope combinations
  let scopeQuery = db.select();
  const selectFields: any = {};
  
  for (const field of config.scope_fields) {
    if (field === 'bank') selectFields.bank = items.bank;
    if (field === 'section') selectFields.section = items.section;
  }
  
  scopeQuery = scopeQuery.from(items).where(eq(items.active, true));
  
  const uniqueScopes = await db
    .selectDistinct(selectFields)
    .from(items)
    .where(eq(items.active, true));

  const groups: ScopeGroup[] = [];
  
  for (const scope of uniqueScopes) {
    const questions = await getEligibleQuestions(config, scope);
    if (questions.length > 0) {
      groups.push({
        key: scope,
        keyString: Object.values(scope).join('_'),
        questions
      });
    }
  }

  return groups;
}

// Create backup table
async function createBackupTable(): Promise<string> {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const backupTableName = `items_backup_${date}`;
  
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.identifier(backupTableName)} AS 
    TABLE items WITH DATA
  `);
  
  console.log(`✅ Created backup table: ${backupTableName}`);
  return backupTableName;
}

// Create audit table
async function createAuditTable(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS rebalance_audit (
      audit_id bigserial primary key,
      run_ts timestamptz default now(),
      id varchar,
      scope_key jsonb,
      before_letter varchar(1),
      after_letter varchar(1),
      before_a text,
      before_b text, 
      before_c text,
      before_d text,
      after_a text,
      after_b text,
      after_c text,
      after_d text,
      reason text
    )
  `);
  
  console.log(`✅ Created audit table: rebalance_audit`);
}

// Check for duplicates after swap
function wouldCreateDuplicates(question: any, fromLetter: string, toLetter: string): boolean {
  const choices = {
    A: question.choiceA,
    B: question.choiceB,
    C: question.choiceC,
    D: question.choiceD
  };

  // Simulate the swap
  const correctText = choices[fromLetter as keyof typeof choices];
  const targetText = choices[toLetter as keyof typeof choices];
  
  const afterChoices = { ...choices };
  afterChoices[fromLetter as keyof typeof choices] = targetText;
  afterChoices[toLetter as keyof typeof choices] = correctText;

  // Normalize and check for duplicates
  const normalized = Object.values(afterChoices).map(choice => 
    (choice || '').toLowerCase().trim()
  );

  const uniqueCount = new Set(normalized).size;
  return uniqueCount !== 4;
}

// Perform atomic swap
async function performSwap(question: any, toLetter: string, scopeKey: Record<string, string>): Promise<boolean> {
  const fromLetter = question.correctChoice;
  
  if (wouldCreateDuplicates(question, fromLetter, toLetter)) {
    console.log(`⚠️ Skipping ${question.id}: would create duplicates`);
    return false;
  }

  try {
    await db.execute(sql`
      WITH before AS (
        SELECT id, choice_a, choice_b, choice_c, choice_d, correct_choice
        FROM items
        WHERE id = ${question.id}
        FOR UPDATE
      )
      UPDATE items i
      SET
        choice_a = CASE 
          WHEN i.correct_choice = 'A' AND ${toLetter} != 'A' THEN before.choice_${sql.raw(toLetter.toLowerCase())}
          WHEN ${toLetter} = 'A' AND i.correct_choice != 'A' THEN before.choice_a
          ELSE i.choice_a 
        END,
        choice_b = CASE 
          WHEN i.correct_choice = 'B' AND ${toLetter} != 'B' THEN before.choice_${sql.raw(toLetter.toLowerCase())}
          WHEN ${toLetter} = 'B' AND i.correct_choice != 'B' THEN before.choice_b
          ELSE i.choice_b 
        END,
        choice_c = CASE 
          WHEN i.correct_choice = 'C' AND ${toLetter} != 'C' THEN before.choice_${sql.raw(toLetter.toLowerCase())}
          WHEN ${toLetter} = 'C' AND i.correct_choice != 'C' THEN before.choice_c
          ELSE i.choice_c 
        END,
        choice_d = CASE 
          WHEN i.correct_choice = 'D' AND ${toLetter} != 'D' THEN before.choice_${sql.raw(toLetter.toLowerCase())}
          WHEN ${toLetter} = 'D' AND i.correct_choice != 'D' THEN before.choice_d
          ELSE i.choice_d 
        END,
        correct_choice = ${toLetter}
      FROM before
      WHERE i.id = before.id;

      INSERT INTO rebalance_audit (
        id, scope_key, before_letter, after_letter,
        before_a, before_b, before_c, before_d,
        after_a, after_b, after_c, after_d,
        reason
      )
      SELECT 
        ${question.id},
        ${JSON.stringify(scopeKey)},
        ${fromLetter},
        ${toLetter},
        ${question.choiceA},
        ${question.choiceB},
        ${question.choiceC},
        ${question.choiceD},
        i.choice_a, i.choice_b, i.choice_c, i.choice_d,
        'rebalance_swap'
      FROM items i WHERE i.id = ${question.id};
    `);
    
    return true;
  } catch (error) {
    console.log(`❌ Failed to swap ${question.id}: ${error}`);
    return false;
  }
}

// Dry run simulation
async function performDryRun(config: Config): Promise<void> {
  console.log("🔍 DRY RUN MODE - No changes will be made");
  console.log("=====================================");
  
  const groups = await createScopeGroups(config);
  
  for (const group of groups) {
    console.log(`\n📊 Scope: ${group.keyString}`);
    console.log(`Questions: ${group.questions.length}`);
    
    const current = calculateDistribution(group.questions);
    const targets = calculateTargets(current.total);
    
    console.log("\nBEFORE Distribution:");
    console.log(`A: ${current.A} (${(current.A/current.total*100).toFixed(1)}%)`);
    console.log(`B: ${current.B} (${(current.B/current.total*100).toFixed(1)}%)`);
    console.log(`C: ${current.C} (${(current.C/current.total*100).toFixed(1)}%)`);
    console.log(`D: ${current.D} (${(current.D/current.total*100).toFixed(1)}%)`);
    
    console.log("\nTARGET Distribution:");
    console.log(`A: ${targets.A} (${(targets.A/current.total*100).toFixed(1)}%)`);
    console.log(`B: ${targets.B} (${(targets.B/current.total*100).toFixed(1)}%)`);
    console.log(`C: ${targets.C} (${(targets.C/current.total*100).toFixed(1)}%)`);
    console.log(`D: ${targets.D} (${(targets.D/current.total*100).toFixed(1)}%)`);
    
    // Simulate moves
    const simulated = { ...current };
    const swapPlans: SwapPlan[] = [];
    
    const letters: (keyof Distribution)[] = ['A', 'B', 'C', 'D'];
    
    for (const fromLetter of letters) {
      if (simulated[fromLetter] > targets[fromLetter]) {
        const excess = simulated[fromLetter] - targets[fromLetter];
        const candidates = group.questions.filter(q => 
          q.correctChoice === fromLetter && !shouldExclude(q).exclude
        );
        
        let moved = 0;
        for (const candidate of candidates.slice(0, excess)) {
          // Find most underrepresented letter
          let toLetter = 'A';
          let maxDeficit = targets.A - simulated.A;
          
          for (const letter of letters) {
            const deficit = targets[letter] - simulated[letter];
            if (deficit > maxDeficit) {
              maxDeficit = deficit;
              toLetter = letter;
            }
          }
          
          if (maxDeficit > 0 && !wouldCreateDuplicates(candidate, fromLetter, toLetter)) {
            swapPlans.push({
              id: candidate.id,
              fromLetter,
              toLetter,
              correctText: candidate[`choice${fromLetter}` as keyof typeof candidate] || '',
              reason: 'rebalance'
            });
            
            simulated[fromLetter]--;
            simulated[toLetter]++;
            moved++;
            
            if (moved >= excess) break;
          }
        }
      }
    }
    
    console.log("\nPROJECTED AFTER Distribution:");
    console.log(`A: ${simulated.A} (${(simulated.A/current.total*100).toFixed(1)}%)`);
    console.log(`B: ${simulated.B} (${(simulated.B/current.total*100).toFixed(1)}%)`);
    console.log(`C: ${simulated.C} (${(simulated.C/current.total*100).toFixed(1)}%)`);
    console.log(`D: ${simulated.D} (${(simulated.D/current.total*100).toFixed(1)}%)`);
    
    console.log(`\n📝 Planned swaps: ${swapPlans.length}`);
    
    if (swapPlans.length > 0) {
      console.log("\nFirst 10 sample swaps:");
      for (const swap of swapPlans.slice(0, 10)) {
        const preview = swap.correctText.substring(0, 60);
        console.log(`${swap.id}: ${swap.fromLetter} → ${swap.toLetter} ("${preview}...")`);
      }
    }
  }
}

// Apply mode
async function performApply(config: Config): Promise<void> {
  console.log("🚀 APPLY MODE - Making real changes");
  console.log("==================================");
  
  // Create backup and audit tables
  const backupTable = await createBackupTable();
  await createAuditTable();
  
  const groups = await createScopeGroups(config);
  let totalSwaps = 0;
  
  for (const group of groups) {
    console.log(`\n📊 Processing scope: ${group.keyString}`);
    console.log(`Questions: ${group.questions.length}`);
    
    let current = calculateDistribution(group.questions);
    const targets = calculateTargets(current.total);
    
    console.log("Starting distribution:");
    console.log(`A: ${current.A}, B: ${current.B}, C: ${current.C}, D: ${current.D}`);
    
    let groupSwaps = 0;
    let batchNumber = 0;
    
    while (!isWithinTolerance(current, targets, config.tolerance_pct)) {
      batchNumber++;
      console.log(`\n🔄 Batch ${batchNumber}`);
      
      // Find most overrepresented letter
      const letters: (keyof Distribution)[] = ['A', 'B', 'C', 'D'];
      let fromLetter = 'A';
      let maxExcess = current.A - targets.A;
      
      for (const letter of letters) {
        const excess = current[letter] - targets[letter];
        if (excess > maxExcess) {
          maxExcess = excess;
          fromLetter = letter;
        }
      }
      
      if (maxExcess <= 0) break;
      
      // Get candidates for this batch
      const candidates = group.questions
        .filter(q => q.correctChoice === fromLetter && !shouldExclude(q).exclude)
        .slice(0, config.batch_size);
      
      if (candidates.length === 0) break;
      
      let batchSwaps = 0;
      
      // Process batch in transaction
      await db.transaction(async (tx) => {
        for (const candidate of candidates) {
          // Find most underrepresented letter
          let toLetter = 'A';
          let maxDeficit = targets.A - current.A;
          
          for (const letter of letters) {
            const deficit = targets[letter] - current[letter];
            if (deficit > maxDeficit) {
              maxDeficit = deficit;
              toLetter = letter;
            }
          }
          
          if (maxDeficit > 0) {
            const success = await performSwap(candidate, toLetter, group.key);
            if (success) {
              current[fromLetter]--;
              current[toLetter]++;
              batchSwaps++;
              groupSwaps++;
              totalSwaps++;
              
              // Update the question in our local array
              candidate.correctChoice = toLetter;
            }
          }
          
          if (isWithinTolerance(current, targets, config.tolerance_pct)) {
            break;
          }
        }
      });
      
      console.log(`Swapped ${batchSwaps} questions`);
      
      if (batchSwaps === 0) break; // No more swaps possible
    }
    
    console.log(`✅ Completed scope ${group.keyString}: ${groupSwaps} swaps`);
    console.log(`Final distribution: A: ${current.A}, B: ${current.B}, C: ${current.C}, D: ${current.D}`);
  }
  
  console.log(`\n🎉 Total swaps completed: ${totalSwaps}`);
  
  // Final validation
  await validateResults();
}

// Validation queries
async function validateResults(): Promise<void> {
  console.log("\n🔍 Running validation checks...");
  
  // Check for invalid correct_choice values
  const invalidChoices = await db.execute(sql`
    SELECT count(*) as count 
    FROM items 
    WHERE correct_choice NOT IN ('A','B','C','D')
  `);
  console.log(`Invalid choice letters: ${invalidChoices.rows[0].count} (expect 0)`);
  
  // Check for empty choices
  const emptyChoices = await db.execute(sql`
    SELECT count(*) as count
    FROM items 
    WHERE choice_a = '' OR choice_b = '' OR choice_c = '' OR choice_d = '' 
       OR choice_a IS NULL OR choice_b IS NULL OR choice_c IS NULL OR choice_d IS NULL
  `);
  console.log(`Empty choices: ${emptyChoices.rows[0].count} (expect 0)`);
  
  // Final distribution check
  const finalDist = await db.execute(sql`
    SELECT correct_choice, count(*) as count
    FROM items 
    WHERE active = true
    GROUP BY correct_choice
    ORDER BY correct_choice
  `);
  
  console.log("\n📊 Final answer distribution:");
  for (const row of finalDist.rows) {
    console.log(`${row.correct_choice}: ${row.count}`);
  }
}

// Main execution
async function main() {
  try {
    const config = parseConfig();
    
    console.log("🎯 ANSWER CHOICE REBALANCING SYSTEM");
    console.log("===================================");
    console.log(`Mode: ${config.mode}`);
    console.log(`Scope: ${config.scope}`);
    console.log(`Tolerance: ±${config.tolerance_pct}%`);
    console.log(`Batch size: ${config.batch_size}`);
    console.log(`Seed: ${config.seed}`);
    if (config.include_only_bank) {
      console.log(`Bank filter: ${config.include_only_bank}`);
    }
    
    if (config.mode === 'dry_run') {
      await performDryRun(config);
    } else {
      await performApply(config);
    }
    
  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await pool.end();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { main, parseConfig };
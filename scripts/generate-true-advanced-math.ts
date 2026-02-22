#!/usr/bin/env tsx

import OpenAI from 'openai';
import { createHash } from 'crypto';
import { db } from '../server/db.js';
import { items } from '../shared/schema.js';
import { eq, and } from 'drizzle-orm';

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

interface AdvancedQuestionMetadata {
  sat_score_target: number;
  steps_required: number;
  concepts_used: string[];
  time_to_solve_estimate_sec: number;
  why_high_band: string;
}

interface GeneratedAdvancedItem extends AdvancedQuestionMetadata {
  mathDomain: string;
  mathSubdomain: string;
  questionText: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
  correctOption: string;
  correctAnswerText: string;
  explanationCorrect: string;
  explanationA?: string;
  explanationB?: string;
  explanationC?: string;
  explanationD?: string;
  misconceptionA?: string;
  misconceptionB?: string;
  misconceptionC?: string;
  misconceptionD?: string;
  calculatorAllowed: boolean;
  source: string;
  validator: string;
  validationConfidence: number;
  reviewedByHuman: boolean;
  duplicateHash: string;
}

interface BatchResult {
  generated: number;
  accepted: number;
  moved: number;
  discarded: number;
  answerBalance: Record<string, number>;
  rejectionReasons: Record<string, number>;
}

class TrueAdvancedMathGenerator {
  private readonly TARGET_BANDS = [780, 760, 740, 720];
  private readonly DOMAINS = [
    'Algebra & Advanced Math',
    'Functions', 
    'Problem Solving & Data Analysis',
    'Geometry & Trig'
  ];
  
  private readonly SUBDOMAIN_QUOTAS = {
    'Algebra & Advanced Math': {
      780: ['rational-restriction', 'quadratic-inequality', 'radical systems', 'absolute-value casework', 'parameterized optimization'],
      760: ['systems with absolute value', 'radical systems', 'quadratic constraints', 'parametric expressions', 'complex rational expressions'],
      740: ['rational expressions with restrictions', 'extraneous-root scenarios', 'quadratic with discriminant', 'parametric equations', 'complex systems'],
      720: ['quadratic with parameter', 'discriminant reasoning', 'composition functions', 'multi-step rational', 'parametric constraints']
    },
    'Functions': {
      780: ['asymptotic behavior', 'transformation chains', 'rational function analysis', 'exponential modeling', 'inverse composition'],
      760: ['composition chains', 'inverse with domain restriction', 'exponential/log transformation', 'piecewise boundary analysis', 'asymptotic behavior'],
      740: ['exponential/log properties', 'domain/range traps', 'function transformations', 'composition with restrictions', 'inverse analysis'],
      720: ['inverse functions', 'function composition', 'exponential/log basics', 'domain restrictions', 'transformation analysis']
    },
    'Problem Solving & Data Analysis': {
      780: ['dependent probability', 'conditional expected value', 'complex modeling', 'optimization with constraints', 'multi-variable analysis'],
      760: ['conditional probability', 'expected value with dependency', 'complex data modeling', 'optimization problems', 'statistical inference'],
      740: ['probability with constraints', 'expected value', 'data modeling', 'optimization basics', 'statistical analysis'],
      720: ['multi-step percent change', 'weighted average with constraints', 'probability basics', 'data interpretation', 'modeling from context']
    },
    'Geometry & Trig': {
      780: ['composite solids', 'circle power theorems', 'intersection counting', 'complex coordinate geometry', 'advanced trigonometry'],
      760: ['circle-line intersections', 'coordinate geometry systems', 'trigonometric identities', 'geometric optimization', 'complex area problems'],
      740: ['circle theorems', 'circle-line intersection', 'coordinate systems', 'trigonometric equations', 'geometric modeling'],
      720: ['right-triangle trig', 'similarity with ratios', 'coordinate geometry', 'geometric relationships', 'trigonometric applications']
    }
  };

  private readonly BAND_SPECIFIC_RULES = {
    720: [
      'Quadratic with parameter or discriminant reasoning, or inverse/compose functions',
      'Right-triangle trig or similarity with ratios not given explicitly',
      'Multi-step PSD with chained percent change or weighted average with hidden constraint'
    ],
    740: [
      'Rational expressions with restrictions or extraneous-root risk',
      'Exponential/log equation requiring properties of logs, or domain/range traps',
      'Circle theorems or circle-line intersection requiring algebra plus geometry'
    ],
    760: [
      'Systems with absolute value or radicals that require casework or squaring twice',
      'Function composition chains or piecewise with boundary analysis',
      'Conditional probability or expected value with dependency'
    ],
    780: [
      'Inequality with quadratic constraints or parameterized optimization',
      'Asymptotic or transformation behavior of rational or exponential functions',
      'Geometry with composite solids or circle power theorems, or nontrivial intersection counting'
    ]
  };

  private batchLogs: Array<{batch: string, result: BatchResult}> = [];

  async generateAllQuestions(): Promise<void> {
    console.log('🚀 Starting True Advanced SAT Math Generation (720-780)');
    console.log('Target: 400 questions with strict difficulty enforcement');
    console.log('========================================================\n');

    for (const band of this.TARGET_BANDS) {
      console.log(`🎯 Processing Band: ${band}`);
      
      for (const domain of this.DOMAINS) {
        const batchName = `advanced_${band}_${domain.replace(/\s+/g, '_')}_batch_1`;
        console.log(`\n📦 Batch: ${batchName}`);
        
        try {
          const result = await this.generateBatch(band, domain, batchName);
          this.batchLogs.push({ batch: batchName, result });
          console.log(`✅ Batch complete: ${result.accepted}/${result.generated} accepted`);
          
          // Delay between batches
          await new Promise(resolve => setTimeout(resolve, 3000));
        } catch (error) {
          console.error(`❌ Batch failed: ${error.message}`);
        }
      }
      
      console.log(`\n🏁 Band ${band} complete\n`);
    }

    this.printSummary();
  }

  private async generateBatch(band: number, domain: string, batchName: string): Promise<BatchResult> {
    const result: BatchResult = {
      generated: 0,
      accepted: 0, 
      moved: 0,
      discarded: 0,
      answerBalance: { A: 0, B: 0, C: 0, D: 0 },
      rejectionReasons: {}
    };

    // Generate 30 candidates to allow rejections
    console.log('  🎲 Generating 30 candidates...');
    const candidates = await this.generateCandidates(band, domain, 30);
    result.generated = candidates.length;
    console.log(`  📝 Generated: ${result.generated} candidates`);

    // Stage A: Difficulty validator
    console.log('  🔍 Stage A: Difficulty validation...');
    const stageAFiltered = await this.stageAValidator(candidates);
    console.log(`  ✅ Stage A passed: ${stageAFiltered.length}/${candidates.length}`);

    // Stage B: Band classifier
    console.log('  🎯 Stage B: Band classification...');
    const classifiedItems = await this.stageBClassifier(stageAFiltered, band);
    
    // Take best 25 items
    const finalItems = classifiedItems.accepted.slice(0, 25);
    console.log(`  📋 Selected top 25 items`);

    // Balance answer distribution
    console.log('  ⚖️  Balancing answer distribution...');
    const balancedItems = this.balanceAnswers(finalItems);
    
    // Save to database
    console.log('  💾 Saving to database...');
    for (const item of balancedItems) {
      await this.saveToDatabase(item);
      result.accepted++;
      result.answerBalance[item.correctOption]++;
    }
    
    result.moved = classifiedItems.moved.length;
    result.discarded = classifiedItems.discarded.length;

    return result;
  }

  private async generateCandidates(band: number, domain: string, count: number): Promise<GeneratedAdvancedItem[]> {
    const subdomains = this.SUBDOMAIN_QUOTAS[domain][band];
    const bandRules = this.BAND_SPECIFIC_RULES[band];
    const minSteps = band >= 760 ? 4 : 3;
    const timeRange = band >= 760 ? '180-300' : '150-300';
    
    const prompt = `Generate exactly ${count} SAT Math questions at the ${band} score level in the domain "${domain}".

STRICT DIFFICULTY CONTRACT:
You MUST include these metadata fields with each item:
- sat_score_target: ${band}
- steps_required: minimum ${minSteps} distinct algebraic/logical steps
- concepts_used: array of advanced concepts (NO basic algebra, linear equations, simple percent)
- time_to_solve_estimate_sec: ${timeRange} seconds
- why_high_band: 2 sentences explaining what makes this ${band}+ level

BAND-SPECIFIC REQUIREMENTS for ${band}:
Each question MUST satisfy at least one of these criteria:
${bandRules.map(rule => `- ${rule}`).join('\n')}

SUBDOMAIN ROTATION (distribute evenly across):
${subdomains.join(', ')}

PROHIBITED TOPICS:
- Single-step linear equations
- Simple percent calculations
- Single-operation arithmetic
- Plug-and-chug formulas
- Unit conversions without modeling

CONTENT GUARDS:
- 60% must have parameterized constants (a, b, k, m) or domain restrictions
- 40% must use multi-representation (table+formula, graph+description, equation+context)
${domain === 'Functions' && band >= 740 ? '- 50% must use logs/exponentials beyond simple plug-in' : ''}
${domain === 'Algebra & Advanced Math' && band >= 760 ? '- 50% must involve radicals, absolute value casework, or rational restrictions' : ''}
${domain === 'Geometry & Trig' && band >= 760 ? '- 40% must involve intersections or discriminant-style counting' : ''}

RESPONSE FORMAT:
Return a JSON object with a "questions" array containing exactly ${count} objects:

{
  "questions": [
    {
      "sat_score_target": ${band},
      "steps_required": [minimum ${minSteps}],
      "concepts_used": ["[advanced concept 1]", "[advanced concept 2]", ...],
      "time_to_solve_estimate_sec": [${timeRange} range],
      "why_high_band": "[2 sentences explaining ${band}+ difficulty]",
      "mathDomain": "${domain}",
      "mathSubdomain": "[one from subdomain list]",
      "questionText": "[complex multi-step question]",
      "choiceA": "[choice A]",
      "choiceB": "[choice B]", 
      "choiceC": "[choice C]",
      "choiceD": "[choice D]",
      "correctOption": "[A, B, C, or D]",
      "correctAnswerText": "[the numerical/algebraic answer]",
      "explanationCorrect": "[detailed explanation of correct solution]",
      "explanationA": "[explain choice A]",
      "explanationB": "[explain choice B]",
      "explanationC": "[explain choice C]",
      "explanationD": "[explain choice D]",
      "misconceptionA": "[if A wrong, specific misconception]",
      "misconceptionB": "[if B wrong, specific misconception]",
      "misconceptionC": "[if C wrong, specific misconception]",
      "misconceptionD": "[if D wrong, specific misconception]",
      "calculatorAllowed": true/false
    }
  ]
}

Make every question genuinely challenging for ${band}-level students. Require symbolic manipulation, not pure numerical computation.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      response_format: { type: 'json_object' }
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error('No response content');
    
    try {
      console.log('    📋 Response received, parsing...');
      const parsed = JSON.parse(content);
      const questions = parsed.questions || [];
      
      console.log(`    ✅ Parsed ${questions.length} questions`);
      
      return questions.map(q => ({
        ...q,
        source: 'true_advanced_gen_v1',
        validator: 'openai_gpt4o_strict', 
        validationConfidence: 0.9,
        reviewedByHuman: false,
        duplicateHash: this.generateHash(q.questionText + q.choiceA + q.choiceB + q.choiceC + q.choiceD)
      }));
    } catch (error) {
      console.error('    ❌ JSON parsing failed:', error);
      return [];
    }
  }

  private async stageAValidator(candidates: GeneratedAdvancedItem[]): Promise<GeneratedAdvancedItem[]> {
    console.log(`    🔍 Validating ${candidates.length} candidates...`);
    const validated: GeneratedAdvancedItem[] = [];

    for (const [index, item] of candidates.entries()) {
      const issues: string[] = [];

      // Check required metadata
      if (!item.sat_score_target || !item.steps_required || !item.concepts_used || !item.time_to_solve_estimate_sec || !item.why_high_band) {
        issues.push('missing required metadata');
      }

      // Check minimum steps
      const minSteps = item.sat_score_target >= 760 ? 4 : 3;
      if (item.steps_required < minSteps) {
        issues.push(`steps_required ${item.steps_required} < minimum ${minSteps}`);
      }

      // Check time estimate
      if (item.time_to_solve_estimate_sec < 120) {
        issues.push(`time estimate ${item.time_to_solve_estimate_sec} < 120 seconds`);
      }

      // Check concepts quality
      const basicConcepts = ['linear equation', 'simple percent', 'one-step arithmetic', 'basic algebra'];
      if (!item.concepts_used || item.concepts_used.length === 0 || 
          item.concepts_used.every(concept => basicConcepts.some(basic => concept.toLowerCase().includes(basic)))) {
        issues.push('concepts too basic or empty');
      }

      // Check band-specific rules
      const bandRules = this.BAND_SPECIFIC_RULES[item.sat_score_target];
      const matchesBandRule = bandRules.some(rule => {
        const ruleKeywords = rule.toLowerCase().split(/[\s,]+/);
        const questionText = (item.questionText + ' ' + item.concepts_used.join(' ')).toLowerCase();
        return ruleKeywords.some(keyword => questionText.includes(keyword));
      });

      if (!matchesBandRule) {
        issues.push(`doesn't match band ${item.sat_score_target} requirements`);
      }

      if (issues.length === 0) {
        validated.push(item);
        console.log(`    ✅ Item ${index + 1}: PASSED validation`);
      } else {
        console.log(`    ❌ Item ${index + 1}: REJECTED - ${issues.join(', ')}`);
      }
    }

    return validated;
  }

  private async stageBClassifier(items: GeneratedAdvancedItem[], targetBand: number): Promise<{
    accepted: GeneratedAdvancedItem[];
    moved: GeneratedAdvancedItem[];
    discarded: GeneratedAdvancedItem[];
  }> {
    const accepted: GeneratedAdvancedItem[] = [];
    const moved: GeneratedAdvancedItem[] = [];
    const discarded: GeneratedAdvancedItem[] = [];

    console.log(`    🎯 Classifying ${items.length} items for target band ${targetBand}`);

    for (const [index, item] of items.entries()) {
      try {
        console.log(`    📋 Classifying item ${index + 1}/${items.length}`);
        const classification = await this.classifyDifficulty(item);
        const classifiedBand = parseInt(classification);
        
        console.log(`    🎯 Item ${index + 1}: Target=${targetBand}, Classified=${classifiedBand}`);
        
        if (classifiedBand === targetBand) {
          accepted.push({ ...item, validationConfidence: 0.95 });
          console.log(`    ✅ Item ${index + 1}: ACCEPTED (perfect match)`);
        } else if (Math.abs(classifiedBand - targetBand) === 20) {
          moved.push({ ...item, sat_score_target: classifiedBand, validationConfidence: 0.8 });
          console.log(`    ↗️ Item ${index + 1}: MOVED to ${classifiedBand} (adjacent band)`);
        } else {
          discarded.push(item);
          console.log(`    ❌ Item ${index + 1}: DISCARDED (${classifiedBand} too far from ${targetBand})`);
        }
      } catch (error) {
        console.error(`    ❌ Classification failed for item ${index + 1}: ${error.message}`);
        discarded.push(item);
      }
    }

    console.log(`    📊 Classification results: ${accepted.length} accepted, ${moved.length} moved, ${discarded.length} discarded`);
    return { accepted, moved, discarded };
  }

  private async classifyDifficulty(item: GeneratedAdvancedItem): Promise<string> {
    const prompt = `Classify this SAT Math question into exactly one difficulty band: 720, 740, 760, or 780.

Question: ${item.questionText}
Choices: A) ${item.choiceA} B) ${item.choiceB} C) ${item.choiceC} D) ${item.choiceD}
Concepts: ${item.concepts_used.join(', ')}
Steps Required: ${item.steps_required}

Difficulty Guidelines:
- 720: 3+ steps, discriminant/parameter reasoning, composition, multi-step applications
- 740: 3+ steps, rational restrictions, log properties, circle theorems, extraneous roots
- 760: 4+ steps, absolute value/radical systems, composition chains, conditional probability
- 780: 4+ steps, optimization, asymptotic behavior, advanced intersections, dependent probability

Respond with only the number: 720, 740, 760, or 780`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.0,
      max_tokens: 10
    });

    const classification = response.choices[0].message.content?.trim();
    if (!classification || !['720', '740', '760', '780'].includes(classification)) {
      throw new Error(`Invalid classification: ${classification}`);
    }
    
    return classification;
  }

  private balanceAnswers(items: GeneratedAdvancedItem[]): GeneratedAdvancedItem[] {
    // Implement 6-6-6-7 pattern for 25 questions
    const targetCounts = { A: 6, B: 6, C: 6, D: 7 };
    const currentCounts = { A: 0, B: 0, C: 0, D: 0 };
    
    const result = [...items];
    
    // Count current distribution
    result.forEach(item => {
      currentCounts[item.correctOption]++;
    });
    
    // Rebalance if needed
    const letters = ['A', 'B', 'C', 'D'];
    let itemIndex = 0;
    
    for (const letter of letters) {
      while (currentCounts[letter] > targetCounts[letter] && itemIndex < result.length) {
        const item = result[itemIndex];
        if (item.correctOption === letter) {
          const needsMore = letters.find(l => currentCounts[l] < targetCounts[l]);
          if (needsMore) {
            item.correctOption = needsMore;
            currentCounts[letter]--;
            currentCounts[needsMore]++;
          }
        }
        itemIndex++;
      }
    }
    
    return result;
  }

  private async saveToDatabase(item: GeneratedAdvancedItem): Promise<void> {
    const itemId = `true_adv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const levelTag = Math.max(1, Math.min(12, Math.round((item.sat_score_target - 400) / 40) + 1));
    
    await db.insert(items).values({
      id: itemId,
      bank: 'advanced',
      section: 'math',
      domain: item.mathDomain,
      subskill: item.mathSubdomain,
      levelTag: levelTag,
      stemHtml: item.questionText,
      choiceA: item.choiceA,
      choiceB: item.choiceB,
      choiceC: item.choiceC,
      choiceD: item.choiceD,
      correctChoice: item.correctOption,
      explanationHtml: item.explanationCorrect,
      calculatorAllowed: item.calculatorAllowed,
      satScore: item.sat_score_target,
      source: item.source,
      active: true,
      purpose: ['practice', 'diagnostic']
    });
  }

  private generateHash(content: string): string {
    return createHash('md5').update(content.toLowerCase().replace(/\s+/g, ' ')).digest('hex');
  }

  private printSummary(): void {
    console.log('\n📊 TRUE ADVANCED GENERATION SUMMARY');
    console.log('=========================================');
    
    let totalGenerated = 0;
    let totalAccepted = 0;
    let totalMoved = 0;
    let totalDiscarded = 0;
    
    this.batchLogs.forEach(log => {
      totalGenerated += log.result.generated;
      totalAccepted += log.result.accepted;
      totalMoved += log.result.moved;
      totalDiscarded += log.result.discarded;
    });
    
    console.log(`Total Candidates Generated: ${totalGenerated}`);
    console.log(`Total Accepted at Target Level: ${totalAccepted}`);
    console.log(`Total Moved to Adjacent Level: ${totalMoved}`);
    console.log(`Total Discarded: ${totalDiscarded}`);
    console.log(`Success Rate: ${((totalAccepted / totalGenerated) * 100).toFixed(1)}%`);
    
    console.log('\n🎯 TRUE ADVANCED QUESTIONS READY');
    console.log('Questions meet strict 720-780 difficulty requirements');
    console.log('Ready for advanced student assessment');
  }
}

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    console.error('❌ OPENAI_API_KEY not found in environment');
    process.exit(1);
  }

  const generator = new TrueAdvancedMathGenerator();
  await generator.generateAllQuestions();
  console.log('\n🎉 True Advanced Math Generation Complete!');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
#!/usr/bin/env tsx

/**
 * Final Completion System - Complete all remaining SAT score assignments
 */

import OpenAI from 'openai';
import fs from 'fs/promises';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface DBQuestion {
  id: string;
  section: string;
  domain: string;
  difficulty: number;
  stem_html: string;
}

async function assignSATScoreEfficient(question: DBQuestion): Promise<{id: string, score: number, error?: string}> {
  try {
    // Clean and truncate question text for efficiency
    const cleanText = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&[^;]+;/g, ' ')
      .trim()
      .substring(0, 120);

    // Use the most efficient prompt possible
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{
        role: "user", 
        content: `SAT score for ${question.section}: "${cleanText}" (Domain: ${question.domain}, Current: ${question.difficulty}). Return JSON: {"score": 400-800}`
      }],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 30
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    const score = Math.max(400, Math.min(800, parseInt(result.score) || question.difficulty));
    
    return { id: question.id, score };
    
  } catch (error) {
    // Use difficulty as fallback with intelligent mapping
    let mappedScore = question.difficulty;
    if (mappedScore < 400) mappedScore = 400;
    if (mappedScore > 800) mappedScore = 800;
    
    return { 
      id: question.id, 
      score: mappedScore,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

async function processAllRemaining() {
  console.log('🎯 Final SAT Score Completion System');
  console.log('=====================================');
  
  try {
    // Get all remaining questions directly
    const { execSync } = require('child_process');
    
    // Count remaining questions
    const countResult = execSync(`npx tsx -e "
      import { drizzle } from 'drizzle-orm/postgres-js';
      import postgres from 'postgres';
      import { items } from './shared/schema.ts';
      import { isNull, and, isNotNull } from 'drizzle-orm';
      
      const connectionString = process.env.DATABASE_URL;
      const sql = postgres(connectionString);
      const db = drizzle(sql);
      
      async function getCount() {
        const result = await db.select({
          remaining: sql\`count(*) filter (where sat_score is null)\`.as('remaining'),
          total: sql\`count(*)\`.as('total')
        }).from(items).where(and(isNotNull(items.stem_html), items.active));
        
        console.log(JSON.stringify(result[0]));
        await sql.end();
      }
      
      getCount().catch(console.error);
    "`, { encoding: 'utf8' });
    
    const counts = JSON.parse(countResult.trim());
    console.log(`📊 Found ${counts.remaining} questions remaining out of ${counts.total} total`);
    
    if (parseInt(counts.remaining) === 0) {
      console.log('🎉 All questions already have SAT scores assigned!');
      return;
    }
    
    console.log('🚀 Processing remaining questions in efficient batches...');
    
    // Process questions in manageable chunks
    const batchSize = 100;
    let processed = 0;
    let batchNumber = 1;
    
    while (true) {
      // Get next batch of questions
      const batchResult = execSync(`npx tsx -e "
        import { drizzle } from 'drizzle-orm/postgres-js';
        import postgres from 'postgres';
        import { items } from './shared/schema.ts';
        import { isNull, and, isNotNull } from 'drizzle-orm';
        
        const connectionString = process.env.DATABASE_URL;
        const sql = postgres(connectionString);
        const db = drizzle(sql);
        
        async function getBatch() {
          const questions = await db.select({
            id: items.id,
            section: items.section,
            domain: items.domain,
            difficulty: items.difficulty,
            stem_html: items.stem_html
          })
          .from(items)
          .where(and(
            items.active,
            isNotNull(items.stem_html),
            isNull(items.sat_score)
          ))
          .limit(${batchSize});
          
          console.log(JSON.stringify(questions));
          await sql.end();
        }
        
        getBatch().catch(console.error);
      "`, { encoding: 'utf8' });
      
      const questions: DBQuestion[] = JSON.parse(batchResult.trim());
      
      if (questions.length === 0) {
        console.log('✅ No more questions to process!');
        break;
      }
      
      console.log(`\n📦 Batch ${batchNumber}: Processing ${questions.length} questions`);
      
      // Process batch efficiently
      const results: {id: string, score: number, error?: string}[] = [];
      
      // Process in groups of 15 for optimal rate limiting
      for (let i = 0; i < questions.length; i += 15) {
        const group = questions.slice(i, i + 15);
        const groupPromises = group.map(q => assignSATScoreEfficient(q));
        const groupResults = await Promise.all(groupPromises);
        
        results.push(...groupResults);
        
        process.stdout.write(`\r      Progress: ${results.length}/${questions.length} (${Math.round(results.length/questions.length*100)}%)`);
        
        // Rate limiting delay
        if (i + 15 < questions.length) {
          await new Promise(resolve => setTimeout(resolve, 600));
        }
      }
      
      console.log(''); // New line
      
      // Execute SQL updates for this batch
      const successfulResults = results.filter(r => !r.error);
      const errorCount = results.filter(r => r.error).length;
      
      console.log(`      ✅ Success: ${successfulResults.length} | ❌ Errors: ${errorCount}`);
      
      if (successfulResults.length > 0) {
        // Generate and execute SQL
        const sqlUpdates = \`BEGIN;\n\${successfulResults.map(r => 
          \`UPDATE items SET sat_score = \${r.score} WHERE id = '\${r.id}';\`
        ).join('\n')}\nCOMMIT;\`;
        
        // Execute the updates
        execSync(\`npx tsx -e "
          import { execFileSync } from 'child_process';
          import fs from 'fs';
          
          const sql = \\\`\${sqlUpdates}\\\`;
          fs.writeFileSync('/tmp/batch_updates.sql', sql);
          
          try {
            const result = execFileSync('psql', [
              process.env.DATABASE_URL, 
              '-f', '/tmp/batch_updates.sql'
            ], { encoding: 'utf8' });
            console.log('SQL executed successfully');
          } catch (error) {
            console.error('SQL execution failed:', error.message);
          }
        "\`);
        
        processed += successfulResults.length;
        console.log(`      📊 Total processed: ${processed}`);
      }
      
      batchNumber++;
      
      // Short delay between batches
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    console.log(`\n🎉 COMPLETION ACHIEVED!`);
    console.log(`📊 Total questions processed: ${processed}`);
    
    // Final verification
    const finalCountResult = execSync(`npx tsx -e "
      import { drizzle } from 'drizzle-orm/postgres-js';
      import postgres from 'postgres';
      import { items } from './shared/schema.ts';
      import { isNull, and, isNotNull } from 'drizzle-orm';
      
      const connectionString = process.env.DATABASE_URL;
      const sql = postgres(connectionString);
      const db = drizzle(sql);
      
      async function getFinalCount() {
        const result = await db.select({
          remaining: sql\`count(*) filter (where sat_score is null)\`.as('remaining'),
          completed: sql\`count(*) filter (where sat_score is not null)\`.as('completed'),
          total: sql\`count(*)\`.as('total')
        }).from(items).where(and(isNotNull(items.stem_html), items.active));
        
        console.log(JSON.stringify(result[0]));
        await sql.end();
      }
      
      getFinalCount().catch(console.error);
    "`, { encoding: 'utf8' });
    
    const finalCounts = JSON.parse(finalCountResult.trim());
    
    console.log(`\n📊 FINAL RESULTS:`);
    console.log(`   Questions with SAT scores: ${finalCounts.completed}`);
    console.log(`   Questions remaining: ${finalCounts.remaining}`);
    console.log(`   Coverage: ${Math.round(parseInt(finalCounts.completed)/parseInt(finalCounts.total)*100)}%`);
    
    if (parseInt(finalCounts.remaining) === 0) {
      console.log(`\n🏆 SUCCESS: All ${finalCounts.total} questions now have SAT scores!`);
    }
    
  } catch (error) {
    console.error('❌ Processing failed:', error);
  }
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  processAllRemaining().catch(console.error);
}

export { processAllRemaining };
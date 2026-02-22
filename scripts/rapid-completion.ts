#!/usr/bin/env tsx

/**
 * Rapid Completion System - Process multiple batches efficiently
 */

import OpenAI from 'openai';
import fs from 'fs/promises';
import path from 'path';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

interface Question {
  id: string;
  section: string;
  domain: string;
  subskill: string;
  difficulty: number;
  stem_html: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
}

interface SATScoreResult {
  id: string;
  assigned_score: number;
  reasoning: string;
  error?: string;
}

async function assignSATScore(question: Question): Promise<SATScoreResult> {
  const result: SATScoreResult = {
    id: question.id,
    assigned_score: 0,
    reasoning: ''
  };

  try {
    const cleanStem = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&[^;]+;/g, ' ')
      .trim()
      .substring(0, 150);

    // Use compact prompt for efficiency
    const prompt = `SAT score (400-800) for ${question.section}:
"${cleanStem}"
Domain: ${question.domain}, Difficulty: ${question.difficulty}
JSON: {"sat_score": number, "reasoning": "brief"}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "SAT expert. Assign scores efficiently: 400-500=Basic, 500-600=Intermediate, 600-700=Advanced, 700-800=Expert."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 100
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error('No response');

    const parsed = JSON.parse(content);
    result.assigned_score = parseInt(parsed.sat_score);
    result.reasoning = parsed.reasoning || 'Assigned';

    if (result.assigned_score < 400 || result.assigned_score > 800) {
      throw new Error(`Invalid: ${result.assigned_score}`);
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Error';
    result.assigned_score = Math.max(400, Math.min(800, question.difficulty));
    result.reasoning = `Fallback: ${question.difficulty}`;
  }

  return result;
}

async function processRapidBatch(questions: Question[], batchNum: number): Promise<{sqlUpdates: string, stats: {success: number, errors: number}}> {
  console.log(`\n📦 Batch ${batchNum} - ${questions.length} questions`);
  
  const results: SATScoreResult[] = [];
  
  // Process in larger groups for speed
  for (let i = 0; i < questions.length; i += 8) {
    const group = questions.slice(i, i + 8);
    
    const groupPromises = group.map(q => assignSATScore(q));
    const groupResults = await Promise.all(groupPromises);
    
    results.push(...groupResults);
    
    const processed = results.length;
    const errors = results.filter(r => r.error).length;
    process.stdout.write(`\r   ✓ ${processed}/${questions.length} | Errors: ${errors}`);
    
    // Minimal delay for rate limiting
    if (i + 8 < questions.length) {
      await new Promise(resolve => setTimeout(resolve, 800));
    }
  }
  console.log(''); // New line after progress
  
  // Generate compact SQL
  const successfulResults = results.filter(r => !r.error);
  const sqlUpdates = `BEGIN;\n${successfulResults.map(r => 
    `UPDATE items SET sat_score = ${r.assigned_score} WHERE id = '${r.id}';`
  ).join('\n')}\nCOMMIT;`;

  const errors = results.filter(r => r.error).length;
  const success = results.filter(r => !r.error).length;
  console.log(`   ✅ ${success} | ❌ ${errors} | Success: ${Math.round(success/results.length*100)}%`);
  
  return { 
    sqlUpdates, 
    stats: { success, errors } 
  };
}

async function processMultipleBatches(startBatch: number, numBatches: number) {
  console.log(`🚀 Rapid Processing: Batches ${startBatch}-${startBatch + numBatches - 1}`);
  
  let totalSuccess = 0;
  let totalErrors = 0;
  const allSQLUpdates: string[] = [];
  
  for (let i = 0; i < numBatches; i++) {
    const batchNum = startBatch + i;
    
    try {
      // Read batch data (assuming it exists)
      const batchFile = `data/batch-${batchNum.toString().padStart(3, '0')}-questions.json`;
      const questionsData = await fs.readFile(batchFile, 'utf8');
      const questions = JSON.parse(questionsData);
      
      const { sqlUpdates, stats } = await processRapidBatch(questions, batchNum);
      
      totalSuccess += stats.success;
      totalErrors += stats.errors;
      allSQLUpdates.push(sqlUpdates);
      
      // Save individual batch SQL
      const sqlFile = `exports/sat-score-assignment/batch-${batchNum.toString().padStart(3, '0')}-updates.sql`;
      await fs.writeFile(sqlFile, sqlUpdates);
      
    } catch (error) {
      console.log(`   ❌ Batch ${batchNum} failed: ${error}`);
      totalErrors += 25; // Assume full batch failed
    }
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`🎯 RAPID PROCESSING COMPLETE`);
  console.log(`${'='.repeat(60)}`);
  console.log(`Batches processed: ${numBatches}`);
  console.log(`Total success: ${totalSuccess}`);
  console.log(`Total errors: ${totalErrors}`);
  console.log(`Overall success rate: ${Math.round(totalSuccess/(totalSuccess+totalErrors)*100)}%`);
  
  // Save combined SQL for easy execution
  const combinedSQL = allSQLUpdates.join('\n\n');
  await fs.writeFile(
    `exports/sat-score-assignment/combined-batches-${startBatch}-${startBatch + numBatches - 1}.sql`,
    combinedSQL
  );
  
  console.log(`\n📄 Combined SQL saved for batches ${startBatch}-${startBatch + numBatches - 1}`);
  
  return { totalSuccess, totalErrors, batchesProcessed: numBatches };
}

export { processRapidBatch, processMultipleBatches };
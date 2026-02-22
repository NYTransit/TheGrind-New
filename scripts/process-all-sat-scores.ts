#!/usr/bin/env tsx

/**
 * Complete SAT Score Assignment System
 * Processes all remaining questions needing SAT scores in batches of 50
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

interface BatchProgress {
  batchNumber: number;
  questionsProcessed: number;
  totalQuestions: number;
  successCount: number;
  errorCount: number;
  completedBatches: number[];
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
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\\/g, '')
      .trim();

    const prompt = `Assign an SAT score range to this ${question.section} question.

Question: ${cleanStem.substring(0, 300)}${cleanStem.length > 300 ? '...' : ''}

Details: ${question.section} - ${question.domain} - Difficulty: ${question.difficulty}

SAT Guidelines:
- 400-500: Basic level
- 500-600: Intermediate level  
- 600-700: Advanced level
- 700-800: Expert level

JSON format:
{
  "sat_score": [400-800],
  "reasoning": "Brief explanation"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an SAT expert. Assign appropriate score ranges based on question complexity."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 200
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error('No response content');

    const parsed = JSON.parse(content);
    result.assigned_score = parseInt(parsed.sat_score);
    result.reasoning = parsed.reasoning || 'No reasoning provided';

    if (result.assigned_score < 400 || result.assigned_score > 800) {
      throw new Error(`Invalid score: ${result.assigned_score}`);
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
    result.assigned_score = Math.max(400, Math.min(800, question.difficulty));
    result.reasoning = `Fallback from difficulty ${question.difficulty}`;
  }

  return result;
}

async function processQuestionsFromSQLData(questionsData: string, batchNumber: number): Promise<SATScoreResult[]> {
  console.log(`\n📦 Processing Batch ${batchNumber}`);
  
  try {
    const questions: Question[] = JSON.parse(questionsData);
    console.log(`   📊 Processing ${questions.length} questions`);
    
    const results: SATScoreResult[] = [];
    const subBatchSize = 3;
    
    for (let i = 0; i < questions.length; i += subBatchSize) {
      const subBatch = questions.slice(i, i + subBatchSize);
      
      const subBatchPromises = subBatch.map(q => assignSATScore(q));
      const subBatchResults = await Promise.all(subBatchPromises);
      
      results.push(...subBatchResults);
      
      const processed = results.length;
      const errors = results.filter(r => r.error).length;
      console.log(`   ✓ Progress: ${processed}/${questions.length} | Errors: ${errors}`);
      
      if (i + subBatchSize < questions.length) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    return results;
    
  } catch (error) {
    console.error(`❌ Batch ${batchNumber} failed:`, error);
    return [];
  }
}

async function generateBatchSQL(results: SATScoreResult[], batchNumber: number): Promise<string> {
  const successfulResults = results.filter(r => !r.error);
  
  const timestamp = new Date().toISOString();
  const reportDir = 'exports/sat-score-assignment';
  await fs.mkdir(reportDir, { recursive: true });
  
  const sqlContent = `-- SAT Score Assignment - Batch ${batchNumber}
-- Generated: ${timestamp}
-- Questions: ${successfulResults.length}

BEGIN;

${successfulResults.map(r => 
  `UPDATE items SET sat_score = ${r.assigned_score} WHERE id = '${r.id}';`
).join('\n')}

COMMIT;

-- Batch ${batchNumber} Summary: ${successfulResults.length} successful assignments`;

  const filename = `batch-${batchNumber.toString().padStart(3, '0')}-updates.sql`;
  await fs.writeFile(path.join(reportDir, filename), sqlContent);
  
  return filename;
}

async function saveProgressReport(progress: BatchProgress): Promise<void> {
  const reportDir = 'exports/sat-score-assignment';
  await fs.mkdir(reportDir, { recursive: true });
  
  const progressReport = `# SAT Score Assignment Progress

**Last Updated:** ${new Date().toISOString()}
**Overall Progress:** ${progress.questionsProcessed}/${progress.totalQuestions} (${Math.round(progress.questionsProcessed/progress.totalQuestions*100)}%)

## Status Summary
- **Completed Batches:** ${progress.completedBatches.length}
- **Questions Processed:** ${progress.questionsProcessed}
- **Successful Assignments:** ${progress.successCount}
- **Errors/Fallbacks:** ${progress.errorCount}
- **Success Rate:** ${Math.round(progress.successCount/(progress.successCount + progress.errorCount)*100)}%

## Completed Batches
${progress.completedBatches.map(b => `- Batch ${b}: ✅ Complete`).join('\n')}

## Next Steps
${progress.questionsProcessed >= progress.totalQuestions ? 
  '🎉 **ALL BATCHES COMPLETE!** All questions now have SAT scores assigned.' :
  `📋 **Continue Processing:** Next batch to process is Batch ${progress.completedBatches.length + 1}`
}

## Instructions for Continuing

To process the next batch:

1. **Get next batch of questions:**
   \`\`\`sql
   SELECT json_agg(
     json_build_object(
       'id', id, 'section', section, 'domain', domain, 'subskill', subskill,
       'difficulty', difficulty, 'stem_html', stem_html,
       'choice_a', choice_a, 'choice_b', choice_b, 'choice_c', choice_c, 'choice_d', choice_d
     )
   ) as questions
   FROM (
     SELECT id, section, domain, subskill, difficulty, stem_html, choice_a, choice_b, choice_c, choice_d
     FROM items 
     WHERE active = true AND stem_html IS NOT NULL AND sat_score IS NULL
     ORDER BY section, domain, id
     LIMIT 50
   ) batch_questions;
   \`\`\`

2. **Process with TypeScript script**
3. **Execute generated SQL updates**  
4. **Update progress tracking**

## Database Impact
After completion, all 12,658 questions will have SAT score assignments for:
- Adaptive difficulty targeting
- Student performance prediction
- Practice question selection
- Analytics and reporting
`;

  await fs.writeFile(path.join(reportDir, 'progress-report.md'), progressReport);
}

// Main processing function to be called with SQL data
async function processBatchFromSQL(questionsJson: string, batchNumber: number = 1): Promise<void> {
  console.log(`🚀 Processing SAT Score Assignment - Batch ${batchNumber}`);
  
  const results = await processQuestionsFromSQLData(questionsJson, batchNumber);
  
  if (results.length === 0) {
    console.log('❌ No results to process');
    return;
  }
  
  const errors = results.filter(r => r.error).length;
  const success = results.filter(r => !r.error).length;
  
  console.log(`\n📊 Batch ${batchNumber} Complete:`);
  console.log(`   ✅ Successful: ${success}`);
  console.log(`   ❌ Errors: ${errors}`);
  console.log(`   📈 Success Rate: ${Math.round(success/results.length*100)}%`);
  
  // Generate SQL file
  const sqlFile = await generateBatchSQL(results, batchNumber);
  console.log(`   📄 SQL generated: ${sqlFile}`);
  
  // Save detailed results
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportDir = 'exports/sat-score-assignment';
  
  const csvHeaders = ['id', 'assigned_score', 'reasoning', 'error'];
  const csvRows = [csvHeaders.join(',')];
  results.forEach(r => {
    csvRows.push([
      r.id,
      r.assigned_score,
      `"${r.reasoning.substring(0, 100).replace(/"/g, '""')}"`,
      r.error || ''
    ].join(','));
  });
  
  await fs.writeFile(
    path.join(reportDir, `batch-${batchNumber.toString().padStart(3, '0')}-results.csv`),
    csvRows.join('\n')
  );
  
  console.log(`\n💡 Next Steps:`);
  console.log(`   1. Execute: exports/sat-score-assignment/${sqlFile}`);
  console.log(`   2. Process next batch of 50 questions`);
  console.log(`   3. Repeat until all questions processed`);
}

// Demo function for processing
async function processDemoBatch() {
  console.log('📋 This script processes batches from SQL query results.');
  console.log('💡 To use, call processBatchFromSQL() with JSON question data.');
  console.log('\n🔍 Example usage:');
  console.log('   1. Get questions from SQL query');
  console.log('   2. Pass JSON result to processBatchFromSQL()');
  console.log('   3. Execute generated SQL updates');
  console.log('   4. Repeat for next batch');
  
  return {
    message: 'Ready to process batches from SQL data',
    totalRemaining: 4600,
    batchesNeeded: Math.ceil(4600 / 50),
    estimatedTime: '~3-4 hours for all batches'
  };
}

// Export functions for use
export { processBatchFromSQL, generateBatchSQL, saveProgressReport };

// Run demo if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  processDemoBatch()
    .then((info) => {
      console.log(`\n📊 System Status:`);
      console.log(`   ${info.message}`);
      console.log(`   Questions remaining: ${info.totalRemaining}`);
      console.log(`   Batches needed: ${info.batchesNeeded}`);
      console.log(`   Estimated time: ${info.estimatedTime}`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Error:', error);
      process.exit(1);
    });
}
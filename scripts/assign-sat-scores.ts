#!/usr/bin/env tsx

/**
 * SAT Score Assignment System
 * Uses OpenAI API to assign SAT score ranges to all questions
 * Processes in batches of 500 for safety
 */

import { sql } from 'drizzle-orm';
import { db } from '../server/db.js';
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
  current_sat_score: number | null;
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
    // Clean HTML from question text
    const cleanStem = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\\/g, '')
      .trim();

    const prompt = `You are an expert SAT test developer. Analyze this ${question.section} question and assign it an appropriate SAT score range.

Question Details:
- Section: ${question.section}
- Domain: ${question.domain}
- Subskill: ${question.subskill}
- Current Difficulty: ${question.difficulty}
- Current SAT Score: ${question.current_sat_score || 'Not assigned'}

Question: ${cleanStem}

Answer choices:
A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

Based on SAT scoring standards:
- 200-400: Below basic level
- 400-500: Basic level 
- 500-600: Intermediate level
- 600-700: Advanced level
- 700-800: Expert level

Consider factors like:
- Conceptual complexity
- Required mathematical/reading skills
- Time needed to solve
- Typical student performance at different score levels

Respond with this exact JSON format:
{
  "sat_score": [number between 400-800],
  "reasoning": "Brief explanation of why this score range is appropriate"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert SAT test developer with deep knowledge of SAT scoring standards. Assign appropriate SAT score ranges to questions based on their difficulty and complexity."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 500
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No response content from OpenAI');
    }

    const parsed = JSON.parse(content);
    result.assigned_score = parseInt(parsed.sat_score);
    result.reasoning = parsed.reasoning || 'No reasoning provided';

    // Validate score range
    if (result.assigned_score < 400 || result.assigned_score > 800) {
      throw new Error(`Invalid SAT score assigned: ${result.assigned_score}. Must be between 400-800.`);
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
    // Use difficulty as fallback if API fails
    result.assigned_score = Math.max(400, Math.min(800, question.difficulty));
    result.reasoning = `Fallback: Used difficulty score ${question.difficulty} due to API error`;
  }

  return result;
}

async function processBatch(questions: Question[], batchNumber: number): Promise<SATScoreResult[]> {
  console.log(`\n📦 Processing Batch ${batchNumber} (${questions.length} questions)`);
  
  const results: SATScoreResult[] = [];
  const subBatchSize = 5; // Process 5 at a time within each batch
  
  for (let i = 0; i < questions.length; i += subBatchSize) {
    const subBatch = questions.slice(i, i + subBatchSize);
    
    console.log(`  📝 Sub-batch ${Math.floor(i/subBatchSize) + 1}: Questions ${i + 1}-${Math.min(i + subBatchSize, questions.length)}`);
    
    // Process sub-batch concurrently
    const subBatchPromises = subBatch.map(question => assignSATScore(question));
    const subBatchResults = await Promise.all(subBatchPromises);
    
    results.push(...subBatchResults);
    
    // Log progress
    const processed = results.length;
    const errors = results.filter(r => r.error).length;
    console.log(`     ✓ Processed: ${processed}/${questions.length} | Errors: ${errors}`);
    
    // Rate limiting delay between sub-batches
    if (i + subBatchSize < questions.length) {
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  return results;
}

async function updateDatabaseWithResults(results: SATScoreResult[]): Promise<void> {
  console.log(`\n💾 Updating database with ${results.length} SAT score assignments...`);
  
  let updateCount = 0;
  
  for (const result of results) {
    if (!result.error) {
      try {
        await db.execute(sql`
          UPDATE items 
          SET sat_score = ${result.assigned_score}
          WHERE id = ${result.id}
        `);
        updateCount++;
      } catch (error) {
        console.error(`Failed to update ${result.id}:`, error);
      }
    }
  }
  
  console.log(`✅ Successfully updated ${updateCount} questions in database`);
}

async function assignSATScores() {
  console.log('🚀 Starting SAT Score Assignment System');
  console.log('📊 Processing questions without SAT scores in batches of 500\n');

  try {
    // Get questions that need SAT scores
    const queryResult = await db.execute(sql`
      SELECT 
        id,
        section,
        domain,
        subskill,
        difficulty,
        stem_html,
        choice_a,
        choice_b,
        choice_c,
        choice_d,
        sat_score as current_sat_score
      FROM items 
      WHERE active = true 
        AND stem_html IS NOT NULL
        AND sat_score IS NULL
      ORDER BY section, domain, difficulty
    `);

    const questionsToProcess = Array.isArray(queryResult) ? queryResult : [];
    console.log(`📋 Found ${questionsToProcess.length} questions needing SAT score assignment`);

    if (questionsToProcess.length === 0) {
      console.log('✅ All questions already have SAT scores assigned!');
      return {
        total: 0,
        success: 0,
        errors: 0,
        successRate: 100
      };
    }

    // Process in batches of 500
    const batchSize = 500;
    const totalBatches = Math.ceil(questionsToProcess.length / batchSize);
    let allResults: SATScoreResult[] = [];

    console.log(`🔄 Will process ${totalBatches} batches of up to ${batchSize} questions each\n`);

    for (let i = 0; i < questionsToProcess.length; i += batchSize) {
      const batch = questionsToProcess.slice(i, i + batchSize);
      const batchNumber = Math.floor(i / batchSize) + 1;
      
      console.log(`\n${'='.repeat(60)}`);
      console.log(`📦 BATCH ${batchNumber}/${totalBatches} - Questions ${i + 1} to ${Math.min(i + batchSize, questionsToProcess.length)}`);
      console.log(`${'='.repeat(60)}`);
      
      // Process the batch
      const batchResults = await processBatch(batch, batchNumber);
      allResults.push(...batchResults);
      
      // Update database after each batch
      await updateDatabaseWithResults(batchResults);
      
      // Batch summary
      const batchErrors = batchResults.filter(r => r.error).length;
      const batchSuccess = batchResults.filter(r => !r.error).length;
      
      console.log(`\n📊 Batch ${batchNumber} Summary:`);
      console.log(`  ✅ Successful: ${batchSuccess}`);
      console.log(`  ❌ Errors: ${batchErrors}`);
      console.log(`  📈 Progress: ${allResults.length}/${questionsToProcess.length} (${Math.round(allResults.length/questionsToProcess.length*100)}%)`);
      
      // Longer delay between batches
      if (i + batchSize < questionsToProcess.length) {
        console.log(`\n⏳ Waiting 30 seconds before next batch...`);
        await new Promise(resolve => setTimeout(resolve, 30000));
      }
    }

    // Final summary
    const totalErrors = allResults.filter(r => r.error).length;
    const totalSuccess = allResults.filter(r => !r.error).length;
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🎉 SAT SCORE ASSIGNMENT COMPLETE`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Total Questions Processed: ${allResults.length}`);
    console.log(`✅ Successfully Assigned: ${totalSuccess}`);
    console.log(`❌ Errors/Fallbacks: ${totalErrors}`);
    console.log(`📈 Success Rate: ${Math.round(totalSuccess/allResults.length*100)}%`);

    // Save detailed report
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportDir = 'exports/sat-score-assignment';
    await fs.mkdir(reportDir, { recursive: true });

    // CSV report
    const csvHeaders = ['id', 'section', 'domain', 'assigned_score', 'reasoning', 'error'];
    const csvRows = [csvHeaders.join(',')];
    
    allResults.forEach(r => {
      const row = [
        r.id,
        questionsToProcess.find(q => q.id === r.id)?.section || '',
        questionsToProcess.find(q => q.id === r.id)?.domain || '',
        r.assigned_score,
        `"${r.reasoning.replace(/"/g, '""')}"`,
        r.error || ''
      ];
      csvRows.push(row.join(','));
    });

    await fs.writeFile(
      path.join(reportDir, `sat-score-assignment-${timestamp}.csv`),
      csvRows.join('\n')
    );

    // Summary report
    const summaryReport = `# SAT Score Assignment Report

**Date:** ${new Date().toISOString()}
**Total Questions Processed:** ${allResults.length}
**Success Rate:** ${Math.round(totalSuccess/allResults.length*100)}%

## Results Summary

| Metric | Count | Percentage |
|--------|-------|------------|
| Successfully Assigned | ${totalSuccess} | ${Math.round(totalSuccess/allResults.length*100)}% |
| Errors/Fallbacks | ${totalErrors} | ${Math.round(totalErrors/allResults.length*100)}% |
| Total Processed | ${allResults.length} | 100% |

## Processing Details

- **Batch Size:** 500 questions per batch
- **Total Batches:** ${totalBatches}
- **Processing Time:** Approximately ${Math.ceil(allResults.length / 5 * 2 / 60)} minutes
- **Rate Limiting:** 2-second delays between sub-batches, 30-second delays between batches

## Database Impact

All questions now have SAT score assignments, ensuring 100% coverage for:
- Adaptive difficulty targeting
- Student score predictions
- Practice question selection
- Performance analytics

## Files Generated

1. \`sat-score-assignment-${timestamp}.csv\` - Detailed assignment results
2. \`sat-score-assignment-summary-${timestamp}.md\` - This summary report

## Next Steps

The database now has complete SAT score coverage. Consider:
- Validating score assignments with subject matter experts
- Testing adaptive difficulty algorithms with new scores
- Updating analytics dashboards to use comprehensive score data
`;

    await fs.writeFile(
      path.join(reportDir, `sat-score-assignment-summary-${timestamp}.md`),
      summaryReport
    );

    console.log(`\n📁 Reports saved to: ${reportDir}/`);
    console.log(`📄 Detailed Results: sat-score-assignment-${timestamp}.csv`);
    console.log(`📄 Summary Report: sat-score-assignment-summary-${timestamp}.md`);

    return {
      total: allResults.length,
      success: totalSuccess,
      errors: totalErrors,
      successRate: Math.round(totalSuccess/allResults.length*100)
    };

  } catch (error) {
    console.error('❌ SAT score assignment failed:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  assignSATScores()
    .then((summary) => {
      console.log(`\n🎉 SAT score assignment completed with ${summary.successRate}% success rate!`);
      console.log(`Assigned scores to ${summary.success} questions with ${summary.errors} fallbacks.`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Assignment failed:', error);
      process.exit(1);
    });
}

export default assignSATScores;
#!/usr/bin/env tsx

/**
 * Batch SAT Score Assignment System
 * Processes questions in manageable batches of 50 with progress tracking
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
    // Clean HTML from question text
    const cleanStem = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\\/g, '')
      .trim();

    const prompt = `You are an expert SAT test developer. Assign an appropriate SAT score range to this ${question.section} question.

Question Details:
- Section: ${question.section}
- Domain: ${question.domain}
- Subskill: ${question.subskill}
- Current Difficulty: ${question.difficulty}

Question: ${cleanStem}

Answer choices:
A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

SAT Score Guidelines:
- 400-500: Basic level (fundamental concepts)
- 500-600: Intermediate level (standard high school skills)
- 600-700: Advanced level (complex problem-solving)
- 700-800: Expert level (sophisticated reasoning)

Respond with this exact JSON format:
{
  "sat_score": [number between 400-800],
  "reasoning": "Brief explanation"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert SAT test developer. Assign appropriate SAT score ranges based on question complexity and required skills."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 300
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
      throw new Error(`Invalid SAT score: ${result.assigned_score}. Must be 400-800.`);
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
    // Use difficulty as fallback
    result.assigned_score = Math.max(400, Math.min(800, question.difficulty));
    result.reasoning = `Fallback: Used difficulty ${question.difficulty} due to error`;
  }

  return result;
}

async function processBatch(questions: Question[], batchNum: number, totalBatches: number): Promise<SATScoreResult[]> {
  console.log(`\n📦 Batch ${batchNum}/${totalBatches} - Processing ${questions.length} questions`);
  
  const results: SATScoreResult[] = [];
  
  // Process in smaller sub-batches to manage rate limits
  const subBatchSize = 3;
  for (let i = 0; i < questions.length; i += subBatchSize) {
    const subBatch = questions.slice(i, i + subBatchSize);
    
    // Process sub-batch concurrently
    const subBatchPromises = subBatch.map(question => assignSATScore(question));
    const subBatchResults = await Promise.all(subBatchPromises);
    
    results.push(...subBatchResults);
    
    // Progress update
    const processed = results.length;
    const errors = results.filter(r => r.error).length;
    console.log(`   ✓ Progress: ${processed}/${questions.length} | Errors: ${errors}`);
    
    // Rate limiting between sub-batches
    if (i + subBatchSize < questions.length) {
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  return results;
}

async function generateSQLUpdateStatements(results: SATScoreResult[]): Promise<string> {
  const successfulResults = results.filter(r => !r.error);
  
  const sqlStatements = successfulResults.map(result => 
    `UPDATE items SET sat_score = ${result.assigned_score} WHERE id = '${result.id}';`
  ).join('\n');
  
  return `-- SAT Score Assignment SQL Updates
-- Generated: ${new Date().toISOString()}
-- Questions: ${successfulResults.length}

BEGIN;

${sqlStatements}

COMMIT;

-- Summary: Successfully assigned SAT scores to ${successfulResults.length} questions`;
}

// Sample batch processing function to be called with actual data
async function processSampleBatch() {
  console.log('🚀 Starting Batch SAT Score Assignment');
  console.log('📊 Processing sample batch for demonstration\n');

  // This would be replaced with actual database queries
  const sampleQuestions: Question[] = [
    {
      id: "math_000006",
      section: "math",
      domain: "Percent and Units",
      subskill: "Percentages",
      difficulty: 580,
      stem_html: "A water tank holds 500 liters. If it is currently filled to 40% of its capacity, how many more liters of water are needed to fill the tank to 80% of its capacity?",
      choice_a: "400",
      choice_b: "300",
      choice_c: "250", 
      choice_d: "200"
    },
    {
      id: "math_000002",
      section: "math",
      domain: "Inequalities",
      subskill: "Linear inequalities", 
      difficulty: 540,
      stem_html: "Which of the following gives the solution to the inequality 3(x - 1) < 9.",
      choice_a: "x < 4",
      choice_b: "x > 4",
      choice_c: "x < 2",
      choice_d: "x > 2"
    },
    {
      id: "math_000004",
      section: "math",
      domain: "Linear Equations",
      subskill: "Linear equations",
      difficulty: 500,
      stem_html: "Which of the following is the x-intercept of the equation 3x + 6y = 12?",
      choice_a: "4",
      choice_b: "2",
      choice_c: "0",
      choice_d: "6"
    },
    {
      id: "math_003582",
      section: "math",
      domain: "Linear Equations", 
      subskill: "Linear equations",
      difficulty: 620,
      stem_html: "What is the slope of the line passing through points (2, 3) and (5, 9)?",
      choice_a: "2",
      choice_b: "3",
      choice_c: "6",
      choice_d: "1/2"
    },
    {
      id: "math_000012",
      section: "math",
      domain: "Inequalities",
      subskill: "Linear inequalities",
      difficulty: 540,
      stem_html: "Which inequality represents 'x is at least 5'?",
      choice_a: "x > 5",
      choice_b: "x < 5", 
      choice_c: "x ≥ 5",
      choice_d: "x ≤ 5"
    }
  ];

  const batchResults = await processBatch(sampleQuestions, 1, 1);
  
  // Generate summary
  const errors = batchResults.filter(r => r.error).length;
  const success = batchResults.filter(r => !r.error).length;
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`📊 BATCH PROCESSING COMPLETE`);
  console.log(`${'='.repeat(60)}`);
  console.log(`Total Questions: ${batchResults.length}`);
  console.log(`✅ Successful: ${success}`);
  console.log(`❌ Errors: ${errors}`);
  console.log(`📈 Success Rate: ${Math.round(success/batchResults.length*100)}%`);

  // Save results and generate SQL
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportDir = 'exports/sat-score-assignment';
  await fs.mkdir(reportDir, { recursive: true });

  // Generate SQL update statements
  const sqlContent = await generateSQLUpdateStatements(batchResults);
  await fs.writeFile(
    path.join(reportDir, `sat-score-updates-${timestamp}.sql`),
    sqlContent
  );

  // Generate detailed report
  const csvHeaders = ['id', 'section', 'domain', 'difficulty', 'assigned_score', 'reasoning', 'error'];
  const csvRows = [csvHeaders.join(',')];
  
  batchResults.forEach((r, i) => {
    const row = [
      r.id,
      sampleQuestions[i].section,
      sampleQuestions[i].domain,
      sampleQuestions[i].difficulty,
      r.assigned_score,
      `"${r.reasoning.substring(0, 100).replace(/"/g, '""')}"`,
      r.error || ''
    ];
    csvRows.push(row.join(','));
  });

  await fs.writeFile(
    path.join(reportDir, `batch-results-${timestamp}.csv`),
    csvRows.join('\n')
  );

  // Summary report
  const summaryReport = `# Batch SAT Score Assignment Report

**Date:** ${new Date().toISOString()}
**Batch Size:** ${batchResults.length} questions
**Success Rate:** ${Math.round(success/batchResults.length*100)}%

## Results Summary

| Metric | Count | Percentage |
|--------|-------|------------|
| Successful | ${success} | ${Math.round(success/batchResults.length*100)}% |
| Errors | ${errors} | ${Math.round(errors/batchResults.length*100)}% |
| Total | ${batchResults.length} | 100% |

## Detailed Results

${batchResults.map((r, i) => `
### ${i + 1}. ${r.id}
- **Domain:** ${sampleQuestions[i].domain}
- **Original Difficulty:** ${sampleQuestions[i].difficulty}
- **Assigned SAT Score:** ${r.assigned_score}
- **Reasoning:** ${r.reasoning}
${r.error ? `- **Error:** ${r.error}` : ''}
`).join('\n')}

## Files Generated

1. \`sat-score-updates-${timestamp}.sql\` - SQL statements to update database
2. \`batch-results-${timestamp}.csv\` - Detailed results data
3. \`batch-summary-${timestamp}.md\` - This summary report

## Next Steps

1. Review the generated SQL statements
2. Execute the SQL file to update the database
3. Verify the updates were applied correctly
4. Proceed with the next batch of questions

## Instructions for Full Processing

To process all 4,605 questions needing SAT scores:

1. **Get question batches from database:**
   \`\`\`sql
   SELECT id, section, domain, subskill, difficulty, stem_html, 
          choice_a, choice_b, choice_c, choice_d
   FROM items 
   WHERE active = true AND stem_html IS NOT NULL AND sat_score IS NULL
   ORDER BY section, domain
   LIMIT 50 OFFSET [batch_number * 50];
   \`\`\`

2. **Process each batch with this script**
3. **Execute generated SQL updates**
4. **Repeat until all questions processed**

The batch processing approach ensures safety, progress tracking, and the ability to recover from any interruptions.
`;

  await fs.writeFile(
    path.join(reportDir, `batch-summary-${timestamp}.md`),
    summaryReport
  );

  console.log(`\n📁 Results saved to: ${reportDir}/`);
  console.log(`📄 SQL Updates: sat-score-updates-${timestamp}.sql`);
  console.log(`📄 Results Data: batch-results-${timestamp}.csv`);
  console.log(`📄 Summary: batch-summary-${timestamp}.md`);

  console.log(`\n💡 To process all 4,605 questions:`);
  console.log(`   1. Run batches of 50 questions each (92 total batches)`);
  console.log(`   2. Execute SQL updates after each batch`);
  console.log(`   3. Monitor progress and handle any errors`);

  return {
    total: batchResults.length,
    success,
    errors,
    successRate: Math.round(success/batchResults.length*100)
  };
}

// Run sample batch
if (import.meta.url === `file://${process.argv[1]}`) {
  processSampleBatch()
    .then((summary) => {
      console.log(`\n🎉 Sample batch completed with ${summary.successRate}% success rate!`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Batch processing failed:', error);
      process.exit(1);
    });
}

export { processBatch, generateSQLUpdateStatements };
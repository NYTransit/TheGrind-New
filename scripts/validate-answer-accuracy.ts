#!/usr/bin/env tsx

/**
 * Answer Accuracy Validation System
 * Tests 250 random math questions against OpenAI API to validate our answer keys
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

interface ValidationResult {
  id: string;
  section: string;
  domain: string;
  difficulty: number;
  stem_html: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  our_answer: string;
  openai_answer: string;
  matches: boolean;
  openai_explanation: string;
  error?: string;
}

interface ValidationSummary {
  total_tested: number;
  matches: number;
  mismatches: number;
  errors: number;
  accuracy_rate: number;
  mismatched_questions: ValidationResult[];
  error_questions: ValidationResult[];
}

async function validateQuestionWithOpenAI(question: any): Promise<ValidationResult> {
  const result: ValidationResult = {
    id: question.id,
    section: question.section,
    domain: question.domain,
    difficulty: question.difficulty,
    stem_html: question.stem_html,
    choice_a: question.choice_a,
    choice_b: question.choice_b,
    choice_c: question.choice_c,
    choice_d: question.choice_d,
    our_answer: question.correct_choice,
    openai_answer: '',
    matches: false,
    openai_explanation: ''
  };

  try {
    // Clean HTML from question text
    const cleanStem = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();

    const prompt = `You are taking the SAT Mathematics section. Please solve this question carefully and select the correct answer.

Question: ${cleanStem}

Answer choices:
A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

Please respond with your answer in this exact JSON format:
{
  "answer": "A" or "B" or "C" or "D",
  "explanation": "Brief explanation of why this is correct"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert SAT math tutor. Solve each problem step by step and provide the correct answer. Always respond with valid JSON."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 1000
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No response content from OpenAI');
    }

    const parsed = JSON.parse(content);
    result.openai_answer = parsed.answer;
    result.openai_explanation = parsed.explanation;
    result.matches = result.our_answer === result.openai_answer;

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Error validating question ${question.id}:`, error);
  }

  return result;
}

async function validateAnswerAccuracy() {
  console.log('🚀 Starting answer accuracy validation...');
  console.log('📊 Selecting 250 random math questions...');

  try {
    // Get 250 random math questions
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
        correct_choice
      FROM items 
      WHERE active = true 
        AND stem_html IS NOT NULL
        AND section = 'math'
        AND choice_a IS NOT NULL 
        AND choice_b IS NOT NULL 
        AND choice_c IS NOT NULL 
        AND choice_d IS NOT NULL
        AND correct_choice IN ('A', 'B', 'C', 'D')
      ORDER BY RANDOM()
      LIMIT 250
    `);

    // Handle the query result properly
    const questions = Array.isArray(queryResult) ? queryResult : [];
    console.log(`✅ Selected ${questions.length} math questions for validation`);

    const results: ValidationResult[] = [];
    const batchSize = 5;
    let processed = 0;

    // Process in batches to avoid rate limits
    for (let i = 0; i < questions.length; i += batchSize) {
      const batch = questions.slice(i, i + batchSize);
      
      // Process batch concurrently
      const batchPromises = batch.map(question => validateQuestionWithOpenAI(question));
      const batchResults = await Promise.all(batchPromises);
      
      results.push(...batchResults);
      processed += batch.length;
      
      console.log(`📈 Processed ${processed}/${questions.length} questions (${Math.round(processed/questions.length*100)}%)`);
      
      // Rate limiting delay
      if (i + batchSize < questions.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    // Generate summary
    const summary: ValidationSummary = {
      total_tested: results.length,
      matches: results.filter(r => r.matches && !r.error).length,
      mismatches: results.filter(r => !r.matches && !r.error).length,
      errors: results.filter(r => r.error).length,
      accuracy_rate: 0,
      mismatched_questions: results.filter(r => !r.matches && !r.error),
      error_questions: results.filter(r => r.error)
    };

    summary.accuracy_rate = summary.total_tested > 0 
      ? Math.round((summary.matches / (summary.matches + summary.mismatches)) * 100 * 100) / 100
      : 0;

    console.log('\n📊 VALIDATION RESULTS:');
    console.log(`Total Questions Tested: ${summary.total_tested}`);
    console.log(`Matches: ${summary.matches}`);
    console.log(`Mismatches: ${summary.mismatches}`);
    console.log(`Errors: ${summary.errors}`);
    console.log(`Accuracy Rate: ${summary.accuracy_rate}%`);

    // Create detailed report
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportDir = 'exports/answer-validation';
    await fs.mkdir(reportDir, { recursive: true });

    // Generate CSV report
    const csvHeaders = [
      'id', 'section', 'domain', 'difficulty', 'our_answer', 'openai_answer', 
      'matches', 'stem_preview', 'error'
    ];
    
    const csvRows = [csvHeaders.join(',')];
    results.forEach(r => {
      const stemPreview = r.stem_html.replace(/<[^>]*>/g, '').substring(0, 100).replace(/,/g, ';');
      const row = [
        r.id,
        r.section,
        r.domain,
        r.difficulty,
        r.our_answer,
        r.openai_answer,
        r.matches,
        `"${stemPreview}..."`,
        r.error || ''
      ];
      csvRows.push(row.join(','));
    });

    await fs.writeFile(
      path.join(reportDir, `validation-results-${timestamp}.csv`),
      csvRows.join('\n')
    );

    // Generate detailed mismatch report
    if (summary.mismatched_questions.length > 0) {
      const mismatchReport = summary.mismatched_questions.map(q => {
        return `
## Question ID: ${q.id}
**Domain:** ${q.domain} | **Difficulty:** ${q.difficulty}
**Question:** ${q.stem_html.replace(/<[^>]*>/g, '').substring(0, 200)}...

**Choices:**
A) ${q.choice_a}
B) ${q.choice_b}
C) ${q.choice_c}
D) ${q.choice_d}

**Our Answer:** ${q.our_answer}
**OpenAI Answer:** ${q.openai_answer}
**OpenAI Explanation:** ${q.openai_explanation}

---`;
      }).join('\n');

      await fs.writeFile(
        path.join(reportDir, `mismatched-questions-${timestamp}.md`),
        `# Mismatched Questions Report\n\n${mismatchReport}`
      );
    }

    // Generate summary report
    const summaryReport = `# Answer Validation Summary Report

**Date:** ${new Date().toISOString()}
**Questions Tested:** 250 random math questions
**Model Used:** GPT-4o

## Results Overview

| Metric | Count | Percentage |
|--------|-------|------------|
| Total Tested | ${summary.total_tested} | 100% |
| Correct Matches | ${summary.matches} | ${Math.round(summary.matches/summary.total_tested*100)}% |
| Mismatches | ${summary.mismatches} | ${Math.round(summary.mismatches/summary.total_tested*100)}% |
| API Errors | ${summary.errors} | ${Math.round(summary.errors/summary.total_tested*100)}% |

## Accuracy Assessment

**Overall Accuracy Rate:** ${summary.accuracy_rate}%

${summary.accuracy_rate >= 95 ? '✅ **EXCELLENT** - Answer keys are highly accurate' :
  summary.accuracy_rate >= 90 ? '✅ **GOOD** - Answer keys are mostly accurate with minor issues' :
  summary.accuracy_rate >= 80 ? '⚠️ **ACCEPTABLE** - Answer keys need some attention' :
  '❌ **POOR** - Answer keys require significant correction'}

## Quality Analysis

- **Strong Performance:** ${summary.matches} questions (${Math.round(summary.matches/summary.total_tested*100)}%) match OpenAI's answers
- **Requires Review:** ${summary.mismatches} questions (${Math.round(summary.mismatches/summary.total_tested*100)}%) have discrepancies
- **Technical Issues:** ${summary.errors} questions (${Math.round(summary.errors/summary.total_tested*100)}%) had API errors

## Files Generated

1. \`validation-results-${timestamp}.csv\` - Complete results data
2. \`mismatched-questions-${timestamp}.md\` - Detailed mismatch analysis
3. \`validation-summary-${timestamp}.md\` - This summary report

## Recommendations

${summary.accuracy_rate >= 95 ? 
  'Your answer keys demonstrate excellent accuracy. The database is production-ready.' :
  summary.accuracy_rate >= 90 ?
  'Consider reviewing the mismatched questions for potential corrections.' :
  'Recommend thorough review of answer keys, particularly in domains with higher mismatch rates.'}
`;

    await fs.writeFile(
      path.join(reportDir, `validation-summary-${timestamp}.md`),
      summaryReport
    );

    console.log(`\n📁 Reports saved to: ${reportDir}/`);
    console.log(`📄 CSV Data: validation-results-${timestamp}.csv`);
    if (summary.mismatched_questions.length > 0) {
      console.log(`📄 Mismatches: mismatched-questions-${timestamp}.md`);
    }
    console.log(`📄 Summary: validation-summary-${timestamp}.md`);

    return summary;

  } catch (error) {
    console.error('❌ Validation failed:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  validateAnswerAccuracy()
    .then((summary) => {
      console.log('\n🎉 Answer validation completed!');
      console.log(`Final accuracy rate: ${summary.accuracy_rate}%`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Validation failed:', error);
      process.exit(1);
    });
}

export default validateAnswerAccuracy;
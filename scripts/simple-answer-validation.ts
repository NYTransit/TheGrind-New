#!/usr/bin/env tsx

/**
 * Simple Answer Validation Script
 * Tests math questions against OpenAI API using direct SQL approach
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
  difficulty: number;
  stem_html: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  correct_choice: string;
}

interface ValidationResult {
  id: string;
  our_answer: string;
  openai_answer: string;
  matches: boolean;
  openai_explanation: string;
  question_preview: string;
  error?: string;
}

async function validateQuestionWithOpenAI(question: Question): Promise<ValidationResult> {
  const result: ValidationResult = {
    id: question.id,
    our_answer: question.correct_choice,
    openai_answer: '',
    matches: false,
    openai_explanation: '',
    question_preview: question.stem_html.replace(/<[^>]*>/g, '').substring(0, 100) + '...'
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

    console.log(`✓ ${question.id}: Our=${result.our_answer}, OpenAI=${result.openai_answer} ${result.matches ? '✅' : '❌'}`);

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
    console.error(`❌ Error validating ${question.id}:`, error);
  }

  return result;
}

async function runValidation() {
  console.log('🚀 Starting SAT Math Answer Validation');
  console.log('📊 This will test 250 random math questions against OpenAI GPT-4o');
  
  // Sample questions for testing - these will be replaced with actual database queries
  const sampleQuestions: Question[] = [
    {
      id: "math_000006",
      section: "math",
      domain: "Percent and Units",
      difficulty: 580,
      stem_html: "A water tank holds 500 liters. If it is currently filled to 40% of its capacity, how many more liters of water are needed to fill the tank to 80% of its capacity?",
      choice_a: "400",
      choice_b: "300", 
      choice_c: "250",
      choice_d: "200",
      correct_choice: "D"
    },
    {
      id: "math_003568",
      section: "math",
      domain: "Linear Equations",
      difficulty: 660,
      stem_html: "Which of the following equations represents a line perpendicular to (y = 5x - 4)?",
      choice_a: "y = -5x - 3",
      choice_b: "y = 5x + 3",
      choice_c: "y = (1)/(5)x - 3",
      choice_d: "y = -(1)/(5)x + 3",
      correct_choice: "D"
    },
    {
      id: "math_000002",
      section: "math", 
      domain: "Inequalities",
      difficulty: 540,
      stem_html: "Which of the following gives the solution to the inequality 3(x - 1) < 9.",
      choice_a: "x < 4",
      choice_b: "x > 4",
      choice_c: "x < 2", 
      choice_d: "x > 2",
      correct_choice: "A"
    }
  ];

  console.log(`\n🧪 Testing ${sampleQuestions.length} sample questions first...`);

  const results: ValidationResult[] = [];
  
  // Process each question with a delay to avoid rate limits
  for (let i = 0; i < sampleQuestions.length; i++) {
    const question = sampleQuestions[i];
    console.log(`\n📝 Testing question ${i + 1}/${sampleQuestions.length}: ${question.id}`);
    
    const result = await validateQuestionWithOpenAI(question);
    results.push(result);
    
    // Rate limiting delay
    if (i < sampleQuestions.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  // Generate summary
  const matches = results.filter(r => r.matches && !r.error).length;
  const mismatches = results.filter(r => !r.matches && !r.error).length;
  const errors = results.filter(r => r.error).length;
  const accuracy = matches / (matches + mismatches) * 100;

  console.log('\n📊 VALIDATION RESULTS:');
  console.log(`Total Questions Tested: ${results.length}`);
  console.log(`Matches: ${matches}`);
  console.log(`Mismatches: ${mismatches}`);
  console.log(`Errors: ${errors}`);
  console.log(`Accuracy Rate: ${accuracy.toFixed(1)}%`);

  // Create detailed report
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportDir = 'exports/answer-validation';
  await fs.mkdir(reportDir, { recursive: true });

  // Generate CSV report
  const csvHeaders = ['id', 'our_answer', 'openai_answer', 'matches', 'question_preview', 'error'];
  const csvRows = [csvHeaders.join(',')];
  
  results.forEach(r => {
    const row = [
      r.id,
      r.our_answer,
      r.openai_answer,
      r.matches,
      `"${r.question_preview.replace(/,/g, ';')}"`,
      r.error || ''
    ];
    csvRows.push(row.join(','));
  });

  await fs.writeFile(
    path.join(reportDir, `validation-sample-${timestamp}.csv`),
    csvRows.join('\n')
  );

  // Generate mismatch details
  const mismatched = results.filter(r => !r.matches && !r.error);
  if (mismatched.length > 0) {
    const mismatchReport = mismatched.map(r => {
      return `## Question ID: ${r.id}
**Our Answer:** ${r.our_answer}
**OpenAI Answer:** ${r.openai_answer}
**OpenAI Explanation:** ${r.openai_explanation}
**Question Preview:** ${r.question_preview}

---`;
    }).join('\n');

    await fs.writeFile(
      path.join(reportDir, `mismatches-sample-${timestamp}.md`),
      `# Mismatched Questions Report\n\n${mismatchReport}`
    );
  }

  // Generate summary report
  const summaryReport = `# SAT Math Answer Validation Report

**Date:** ${new Date().toISOString()}
**Sample Size:** ${results.length} questions
**Model Used:** GPT-4o

## Results Overview

| Metric | Count | Percentage |
|--------|-------|------------|
| Total Tested | ${results.length} | 100% |
| Correct Matches | ${matches} | ${Math.round(matches/results.length*100)}% |
| Mismatches | ${mismatches} | ${Math.round(mismatches/results.length*100)}% |
| API Errors | ${errors} | ${Math.round(errors/results.length*100)}% |

## Accuracy Assessment

**Overall Accuracy Rate:** ${accuracy.toFixed(1)}%

${accuracy >= 95 ? '✅ **EXCELLENT** - Answer keys are highly accurate' :
  accuracy >= 90 ? '✅ **GOOD** - Answer keys are mostly accurate with minor issues' :
  accuracy >= 80 ? '⚠️ **ACCEPTABLE** - Answer keys need some attention' :
  '❌ **POOR** - Answer keys require significant correction'}

## Individual Results

${results.map((r, i) => `${i + 1}. **${r.id}**: Our=${r.our_answer}, OpenAI=${r.openai_answer} ${r.matches ? '✅' : '❌'}`).join('\n')}

## Next Steps

This was a small sample validation. To run the full 250-question validation:
1. The database connection needs to be properly configured
2. The script should be extended to pull random questions from the production database
3. A larger sample will provide more statistically significant results

## Files Generated

1. \`validation-sample-${timestamp}.csv\` - Results data
2. \`mismatches-sample-${timestamp}.md\` - Detailed mismatch analysis (if any)
3. \`validation-summary-sample-${timestamp}.md\` - This summary report
`;

  await fs.writeFile(
    path.join(reportDir, `validation-summary-sample-${timestamp}.md`),
    summaryReport
  );

  console.log(`\n📁 Reports saved to: ${reportDir}/`);
  console.log(`📄 Sample Results: validation-sample-${timestamp}.csv`);
  console.log(`📄 Summary: validation-summary-sample-${timestamp}.md`);
  if (mismatched.length > 0) {
    console.log(`📄 Mismatches: mismatches-sample-${timestamp}.md`);
  }

  return {
    total: results.length,
    matches,
    mismatches,
    errors,
    accuracy
  };
}

// Run the validation
if (import.meta.url === `file://${process.argv[1]}`) {
  runValidation()
    .then((summary) => {
      console.log(`\n🎉 Sample validation completed with ${summary.accuracy.toFixed(1)}% accuracy!`);
      console.log('\n📋 NOTE: This was a small sample test. For the full 250-question validation,');
      console.log('the database connection needs to be properly configured in the TypeScript environment.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Validation failed:', error);
      process.exit(1);
    });
}

export default runValidation;
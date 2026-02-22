#!/usr/bin/env tsx

/**
 * Math Question Validation Runner
 * Validates a batch of math questions against OpenAI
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
  domain: string;
  difficulty: number;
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
    domain: question.domain,
    difficulty: question.difficulty,
    our_answer: question.correct_choice,
    openai_answer: '',
    matches: false,
    openai_explanation: '',
    question_preview: question.stem_html.replace(/<[^>]*>/g, '').substring(0, 60) + '...'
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
    result.openai_explanation = parsed.explanation || 'No explanation provided';
    result.matches = result.our_answer === result.openai_answer;

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
  }

  return result;
}

async function runMathValidation() {
  console.log('🚀 Starting SAT Math Answer Validation');
  console.log('📊 Testing math questions against OpenAI GPT-4o\n');

  // Sample of math questions from our database
  const sampleQuestions: Question[] = [
    {
      id: "math_008195",
      section: "math",
      domain: "Inequalities",
      difficulty: 540,
      stem_html: "Which of the following represents the solution to the inequality: 7 - 3x ≤ 1.",
      choice_a: "x ≥ 2",
      choice_b: "x ≤ 2",
      choice_c: "x ≥ -2",
      choice_d: "x ≤ -2",
      correct_choice: "A"
    },
    {
      id: "math_007851",
      section: "math",
      domain: "Systems of Equations",
      difficulty: 650,
      stem_html: "Which of the following is the solution of ( 2x + 3y = 12 ) and ( 4x + y = 8 )?",
      choice_a: "(2, 2)",
      choice_b: "(0, 4)",
      choice_c: "(3, 1)",
      choice_d: "(1, 3)",
      correct_choice: "C"
    },
    {
      id: "math_003915",
      section: "math",
      domain: "Trigonometry",
      difficulty: 750,
      stem_html: "If ( sin(θ) = (3)/(5) ) in a right triangle, what is ( cos(θ) )?",
      choice_a: "( (1)/(5) )",
      choice_b: "( (3)/(5) )",
      choice_c: "( (5)/(3) )",
      choice_d: "( (4)/(5) )",
      correct_choice: "D"
    },
    {
      id: "math_005814",
      section: "math",
      domain: "Algebra",
      difficulty: 600,
      stem_html: "Let f(x) = 2x + 3 and g(x) = x - 5. If h(x) = f(g(x)), what is h(4)?",
      choice_a: "-3",
      choice_b: "1",
      choice_c: "5",
      choice_d: "11",
      correct_choice: "B"
    },
    {
      id: "math_001161",
      section: "math",
      domain: "Systems of Equations",
      difficulty: 650,
      stem_html: "Which of the following is the solution to the system of equations ( 3x + 4y = 18 ) and ( 6x + 8y = 36 )?",
      choice_a: "No solution",
      choice_b: "Infinite solutions",
      choice_c: "One solution",
      choice_d: "Two solutions",
      correct_choice: "B"
    },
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
      id: "math_004557",
      section: "math",
      domain: "Data Interpretation",
      difficulty: 580,
      stem_html: "A pie chart shows the distribution of expenses for a company: Marketing (20%), Production (50%), Administration (15%), Other (15%). If total expenses are $200,000, how much is spent on Production?",
      choice_a: "$80,000",
      choice_b: "$100,000",
      choice_c: "$120,000",
      choice_d: "$140,000",
      correct_choice: "C"
    },
    {
      id: "math_000867",
      section: "math",
      domain: "Linear Equations",
      difficulty: 630,
      stem_html: "If the equation of a line is given by ( y = 3x + 7 ), what is the slope of the line?",
      choice_a: "3",
      choice_b: "7",
      choice_c: "10",
      choice_d: "1/3",
      correct_choice: "A"
    },
    {
      id: "math_000723",
      section: "math",
      domain: "Inequalities",
      difficulty: 570,
      stem_html: "Which of the following graphs represents the inequality y ≥ -x + 1?",
      choice_a: "A graph with a solid line passing through (0,1) with a negative slope, shading above.",
      choice_b: "A graph with a dashed line passing through (0,1) with a negative slope, shading below.",
      choice_c: "A graph with a solid line passing through (0,1) with a negative slope, shading below.",
      choice_d: "A graph with a dashed line passing through (0,1) with a negative slope, shading above.",
      correct_choice: "A"
    },
    {
      id: "math_010897",
      section: "math",
      domain: "Percent and Units",
      difficulty: 550,
      stem_html: "A student scored 75% on a test with 80 questions. How many questions did the student answer correctly?",
      choice_a: "60",
      choice_b: "75",
      choice_c: "55",
      choice_d: "65",
      correct_choice: "A"
    }
  ];

  const results: ValidationResult[] = [];
  const totalQuestions = sampleQuestions.length;

  console.log(`Testing ${totalQuestions} representative math questions...\n`);

  // Process each question with rate limiting
  for (let i = 0; i < sampleQuestions.length; i++) {
    const question = sampleQuestions[i];
    console.log(`📝 Testing ${i + 1}/${totalQuestions}: ${question.id} (${question.domain})`);
    
    const result = await validateQuestionWithOpenAI(question);
    results.push(result);
    
    const status = result.error ? '❌ ERROR' : result.matches ? '✅ MATCH' : '❌ MISMATCH';
    console.log(`   Our: ${result.our_answer} | OpenAI: ${result.openai_answer || 'ERROR'} | ${status}`);
    
    // Rate limiting delay
    if (i < sampleQuestions.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  // Generate comprehensive analysis
  const matches = results.filter(r => r.matches && !r.error).length;
  const mismatches = results.filter(r => !r.matches && !r.error).length;
  const errors = results.filter(r => r.error).length;
  const accuracy = matches / (matches + mismatches) * 100;

  console.log('\n' + '='.repeat(60));
  console.log('📊 VALIDATION RESULTS SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total Questions Tested: ${results.length}`);
  console.log(`✅ Matches: ${matches} (${Math.round(matches/results.length*100)}%)`);
  console.log(`❌ Mismatches: ${mismatches} (${Math.round(mismatches/results.length*100)}%)`);
  console.log(`🔧 API Errors: ${errors} (${Math.round(errors/results.length*100)}%)`);
  console.log(`📈 Accuracy Rate: ${accuracy.toFixed(1)}%`);
  console.log('='.repeat(60));

  // Domain-specific analysis
  const domainStats: {[key: string]: {total: number, matches: number}} = {};
  results.filter(r => !r.error).forEach(r => {
    if (!domainStats[r.domain]) {
      domainStats[r.domain] = { total: 0, matches: 0 };
    }
    domainStats[r.domain].total++;
    if (r.matches) domainStats[r.domain].matches++;
  });

  console.log('\n📈 ACCURACY BY DOMAIN:');
  Object.entries(domainStats)
    .sort(([,a], [,b]) => (b.matches/b.total) - (a.matches/a.total))
    .forEach(([domain, stats]) => {
      const domainAccuracy = (stats.matches / stats.total * 100).toFixed(1);
      console.log(`  ${domain}: ${stats.matches}/${stats.total} (${domainAccuracy}%)`);
    });

  // Show mismatches for review
  const mismatched = results.filter(r => !r.matches && !r.error);
  if (mismatched.length > 0) {
    console.log('\n🔍 DETAILED MISMATCH ANALYSIS:');
    mismatched.forEach((r, i) => {
      console.log(`\n${i + 1}. ${r.id} (${r.domain})`);
      console.log(`   Question: ${r.question_preview}`);
      console.log(`   Our Answer: ${r.our_answer}`);
      console.log(`   OpenAI Answer: ${r.openai_answer}`);
      console.log(`   OpenAI Explanation: ${r.openai_explanation}`);
    });
  }

  // Assessment and recommendations
  console.log('\n🎯 QUALITY ASSESSMENT:');
  if (accuracy >= 95) {
    console.log('✅ EXCELLENT: Answer keys demonstrate very high accuracy');
  } else if (accuracy >= 90) {
    console.log('✅ GOOD: Answer keys are mostly accurate with minor issues');
  } else if (accuracy >= 85) {
    console.log('⚠️ ACCEPTABLE: Generally good but some review recommended');
  } else if (accuracy >= 80) {
    console.log('⚠️ NEEDS ATTENTION: Multiple discrepancies require review');
  } else {
    console.log('❌ POOR: Significant issues require immediate attention');
  }

  console.log('\n📋 IMPORTANT NOTES:');
  console.log('• Discrepancies don\'t necessarily indicate errors in our database');
  console.log('• OpenAI can make computational or reasoning mistakes');
  console.log('• Our multi-model correction system may be more accurate');
  console.log('• Each mismatch should be manually reviewed by experts');

  // Save detailed results
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportDir = 'exports/answer-validation';
  await fs.mkdir(reportDir, { recursive: true });

  // Generate CSV report
  const csvHeaders = ['id', 'domain', 'difficulty', 'our_answer', 'openai_answer', 'matches', 'question_preview'];
  const csvRows = [csvHeaders.join(',')];
  
  results.forEach(r => {
    const row = [
      r.id,
      r.domain,
      r.difficulty,
      r.our_answer,
      r.openai_answer || 'ERROR',
      r.matches,
      `"${r.question_preview.replace(/,/g, ';')}"`
    ];
    csvRows.push(row.join(','));
  });

  await fs.writeFile(
    path.join(reportDir, `math-validation-${timestamp}.csv`),
    csvRows.join('\n')
  );

  console.log(`\n📁 Detailed results saved: exports/answer-validation/math-validation-${timestamp}.csv`);

  return {
    total: results.length,
    matches,
    mismatches,
    errors,
    accuracy,
    domainStats
  };
}

// Run the validation
if (import.meta.url === `file://${process.argv[1]}`) {
  runMathValidation()
    .then((summary) => {
      console.log(`\n🎉 Validation completed with ${summary.accuracy.toFixed(1)}% accuracy!`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Validation failed:', error);
      process.exit(1);
    });
}

export default runMathValidation;
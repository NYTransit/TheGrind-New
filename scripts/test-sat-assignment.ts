#!/usr/bin/env tsx

/**
 * Test SAT Score Assignment - Small Batch
 * Tests the assignment process with a small sample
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

    const prompt = `You are an expert SAT test developer. Analyze this ${question.section} question and assign it an appropriate SAT score range.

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

Based on SAT scoring standards:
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

async function testSATAssignment() {
  console.log('🧪 Testing SAT Score Assignment System');
  console.log('📊 Testing with sample questions that need SAT scores\n');

  // Sample questions from our database that need SAT scores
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
    }
  ];

  const results: SATScoreResult[] = [];

  console.log(`Testing ${sampleQuestions.length} sample questions...\n`);

  // Process each question with rate limiting
  for (let i = 0; i < sampleQuestions.length; i++) {
    const question = sampleQuestions[i];
    console.log(`📝 Testing ${i + 1}/${sampleQuestions.length}: ${question.id} (${question.domain})`);
    console.log(`   Current difficulty: ${question.difficulty}`);
    
    const result = await assignSATScore(question);
    results.push(result);
    
    const status = result.error ? '❌ ERROR' : '✅ SUCCESS';
    console.log(`   Assigned SAT Score: ${result.assigned_score} | ${status}`);
    console.log(`   Reasoning: ${result.reasoning.substring(0, 80)}...`);
    
    // Rate limiting delay
    if (i < sampleQuestions.length - 1) {
      console.log(`   ⏳ Waiting 3 seconds...\n`);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }

  // Summary
  const errors = results.filter(r => r.error).length;
  const success = results.filter(r => !r.error).length;
  
  console.log(`\n${'='.repeat(50)}`);
  console.log(`🎯 TEST RESULTS SUMMARY`);
  console.log(`${'='.repeat(50)}`);
  console.log(`Total Questions: ${results.length}`);
  console.log(`✅ Successful: ${success}`);
  console.log(`❌ Errors: ${errors}`);
  console.log(`📈 Success Rate: ${Math.round(success/results.length*100)}%`);

  // Show detailed results
  console.log(`\n📊 DETAILED RESULTS:`);
  results.forEach((r, i) => {
    console.log(`\n${i + 1}. ${r.id}`);
    console.log(`   Original Difficulty: ${sampleQuestions[i].difficulty}`);
    console.log(`   Assigned SAT Score: ${r.assigned_score}`);
    console.log(`   Reasoning: ${r.reasoning}`);
    if (r.error) console.log(`   Error: ${r.error}`);
  });

  // Save test results
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportDir = 'exports/sat-score-assignment';
  await fs.mkdir(reportDir, { recursive: true });

  const testReport = `# SAT Score Assignment Test Report

**Date:** ${new Date().toISOString()}
**Test Sample:** ${results.length} questions
**Success Rate:** ${Math.round(success/results.length*100)}%

## Test Results

${results.map((r, i) => `
### ${i + 1}. ${r.id}
- **Section:** ${sampleQuestions[i].section}
- **Domain:** ${sampleQuestions[i].domain}  
- **Original Difficulty:** ${sampleQuestions[i].difficulty}
- **Assigned SAT Score:** ${r.assigned_score}
- **Reasoning:** ${r.reasoning}
${r.error ? `- **Error:** ${r.error}` : ''}
`).join('\n')}

## Assessment

${success === results.length ? 
  '✅ **READY FOR PRODUCTION**: All test questions successfully assigned SAT scores. The system is ready for full batch processing.' :
  success >= results.length * 0.8 ?
  '✅ **MOSTLY READY**: High success rate indicates system is functional. Monitor for errors during full processing.' :
  '⚠️ **NEEDS REVIEW**: Lower success rate suggests potential issues. Review errors before full processing.'}

## Next Steps

${success === results.length ?
  'Proceed with full batch processing of all 4,605 questions needing SAT scores.' :
  'Review and fix errors before proceeding with full batch processing.'}
`;

  await fs.writeFile(
    path.join(reportDir, `test-sat-assignment-${timestamp}.md`),
    testReport
  );

  console.log(`\n📁 Test report saved: exports/sat-score-assignment/test-sat-assignment-${timestamp}.md`);

  return {
    total: results.length,
    success,
    errors,
    successRate: Math.round(success/results.length*100)
  };
}

// Run the test
if (import.meta.url === `file://${process.argv[1]}`) {
  testSATAssignment()
    .then((summary) => {
      console.log(`\n🎉 Test completed with ${summary.successRate}% success rate!`);
      
      if (summary.successRate === 100) {
        console.log('✅ System ready for full batch processing of 4,605 questions.');
      } else {
        console.log('⚠️ Review errors before proceeding with full processing.');
      }
      
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Test failed:', error);
      process.exit(1);
    });
}

export default testSATAssignment;
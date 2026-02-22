#!/usr/bin/env tsx

import { config } from 'dotenv';
import OpenAI from 'openai';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { Client } from '@neondatabase/serverless';

config();

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ValidationResult {
  itemId: string;
  question: string;
  choices: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  databaseAnswer: string;
  openaiAnswer: string;
  match: boolean;
  explanation?: string;
}

async function validateQuestion(item: any): Promise<ValidationResult> {
  const question = item.stemHtml.replace(/<[^>]*>/g, ''); // Strip HTML tags
  const choices = {
    A: item.choiceA,
    B: item.choiceB, 
    C: item.choiceC,
    D: item.choiceD
  };

  const prompt = `I'm a student taking the SAT. Here is my question:

${question}

Answer Choices:
A) ${choices.A}
B) ${choices.B}
C) ${choices.C}
D) ${choices.D}

Please respond with ONLY the letter (A, B, C, or D) of the correct answer. Do not provide any explanation, just the single letter.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      temperature: 0, // Use deterministic responses for consistency
      max_tokens: 5, // We only need a single letter response
    });

    const openaiAnswer = response.choices[0].message.content?.trim().toUpperCase();
    
    if (!openaiAnswer || !['A', 'B', 'C', 'D'].includes(openaiAnswer)) {
      throw new Error(`Invalid OpenAI response: ${openaiAnswer}`);
    }

    return {
      itemId: item.id,
      question: question.substring(0, 100) + (question.length > 100 ? '...' : ''),
      choices,
      databaseAnswer: item.correctChoice,
      openaiAnswer,
      match: item.correctChoice === openaiAnswer,
    };
  } catch (error) {
    console.error(`Error validating question ${item.id}:`, error);
    return {
      itemId: item.id,
      question: question.substring(0, 100) + '...',
      choices,
      databaseAnswer: item.correctChoice,
      openaiAnswer: 'ERROR',
      match: false,
      explanation: `API Error: ${error.message}`,
    };
  }
}

async function runValidation() {
  console.log('🔍 Starting systematic answer key validation...');
  console.log('📊 Sampling 100 daily drop questions...\n');

  // Initialize database connection
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });
  const db = drizzle(client);

  try {
    // Get 100 random questions from daily drop items
    const items = await client.query(`
      SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice, section
      FROM items 
      WHERE mode = 'daily' 
      AND section IN ('math', 'english')
      ORDER BY RANDOM() 
      LIMIT 100
    `);

    if (!items.rows || items.rows.length === 0) {
      console.error('❌ No questions found in database');
      return;
    }

    console.log(`✅ Found ${items.rows.length} questions to validate\n`);

    const results: ValidationResult[] = [];
    let correctMatches = 0;
    let incorrectMatches = 0;
    let errors = 0;

    // Process questions with rate limiting (avoid hitting OpenAI limits)
    for (let i = 0; i < items.rows.length; i++) {
      const item = {
        id: items.rows[i][0],
        stemHtml: items.rows[i][1],
        choiceA: items.rows[i][2],
        choiceB: items.rows[i][3],
        choiceC: items.rows[i][4],
        choiceD: items.rows[i][5],
        correctChoice: items.rows[i][6],
        section: items.rows[i][7],
      };

      process.stdout.write(`Validating question ${i + 1}/100... `);
      
      const result = await validateQuestion(item);
      results.push(result);

      if (result.openaiAnswer === 'ERROR') {
        errors++;
        console.log('❌ ERROR');
      } else if (result.match) {
        correctMatches++;
        console.log('✅ MATCH');
      } else {
        incorrectMatches++;
        console.log(`❌ MISMATCH (DB: ${result.databaseAnswer}, AI: ${result.openaiAnswer})`);
      }

      // Rate limiting: Wait 100ms between requests
      if (i < items.rows.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    // Generate summary report
    console.log('\n' + '='.repeat(80));
    console.log('📈 VALIDATION SUMMARY REPORT');
    console.log('='.repeat(80));
    console.log(`Total Questions Validated: ${results.length}`);
    console.log(`✅ Correct Matches: ${correctMatches} (${Math.round((correctMatches/results.length)*100)}%)`);
    console.log(`❌ Incorrect Matches: ${incorrectMatches} (${Math.round((incorrectMatches/results.length)*100)}%)`);
    console.log(`⚠️  API Errors: ${errors} (${Math.round((errors/results.length)*100)}%)`);
    console.log('='.repeat(80));

    if (incorrectMatches > 0) {
      console.log('\n🚨 QUESTIONS WITH INCORRECT ANSWER KEYS:');
      console.log('-'.repeat(80));
      
      const incorrectResults = results.filter(r => !r.match && r.openaiAnswer !== 'ERROR');
      
      incorrectResults.forEach((result, index) => {
        console.log(`\n${index + 1}. Question ID: ${result.itemId}`);
        console.log(`   Question: ${result.question}`);
        console.log(`   A) ${result.choices.A}`);
        console.log(`   B) ${result.choices.B}`);
        console.log(`   C) ${result.choices.C}`);
        console.log(`   D) ${result.choices.D}`);
        console.log(`   🏛️  Database Answer: ${result.databaseAnswer}`);
        console.log(`   🤖 OpenAI Answer: ${result.openaiAnswer}`);
        console.log(`   ❌ MISMATCH DETECTED`);
      });

      console.log('\n📝 RECOMMENDED ACTIONS:');
      console.log('1. Review the mismatched questions above');
      console.log('2. Verify OpenAI answers against official SAT standards');
      console.log('3. Update database answer keys for verified incorrect entries');
      console.log('4. Consider expanding validation to entire question bank');
    }

    if (errors > 0) {
      console.log('\n⚠️  API ERRORS ENCOUNTERED:');
      console.log('-'.repeat(40));
      const errorResults = results.filter(r => r.openaiAnswer === 'ERROR');
      errorResults.forEach((result, index) => {
        console.log(`${index + 1}. ${result.itemId}: ${result.explanation}`);
      });
    }

    // Save detailed results to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `validation_results/answer-key-validation-${timestamp}.json`;
    
    // Ensure directory exists
    const fs = await import('fs');
    if (!fs.existsSync('validation_results')) {
      fs.mkdirSync('validation_results');
    }

    fs.writeFileSync(filename, JSON.stringify({
      timestamp: new Date().toISOString(),
      summary: {
        totalQuestions: results.length,
        correctMatches,
        incorrectMatches,
        errors,
        accuracyRate: Math.round((correctMatches/results.length)*100)
      },
      results
    }, null, 2));

    console.log(`\n💾 Detailed results saved to: ${filename}`);
    console.log('\nValidation complete! 🎉');

  } catch (error) {
    console.error('💥 Fatal error during validation:', error);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runValidation()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { runValidation, validateQuestion };
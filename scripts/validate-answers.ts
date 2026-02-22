import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import { items } from '../shared/schema.js';
import { eq, and, sql } from 'drizzle-orm';
import OpenAI from 'openai';
import * as dotenv from 'dotenv';
import * as schema from '../shared/schema.js';

dotenv.config();

neonConfig.webSocketConstructor = ws;

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle({ client: pool, schema });

interface ValidationResult {
  questionId: string;
  ourAnswer: string;
  openaiAnswer: string;
  matches: boolean;
  question: string;
  choices: string[];
  error?: string;
}

async function validateAnswers(sampleSize: number = 250) {
  console.log(`🔍 ANSWER VALIDATION SYSTEM`);
  console.log(`===============================`);
  console.log(`Sample size: ${sampleSize} random math questions`);
  console.log(`Start time: ${new Date().toLocaleString()}\n`);

  try {
    // Get random math questions
    console.log(`📊 Fetching ${sampleSize} random math questions...`);
    const randomQuestions = await db
      .select()
      .from(items)
      .where(
        and(
          eq(items.section, 'math'),
          sql`${items.stemHtml} IS NOT NULL`,
          sql`${items.choiceA} IS NOT NULL`,
          sql`${items.correctChoice} IS NOT NULL`
        )
      )
      .orderBy(sql`RANDOM()`)
      .limit(sampleSize);

    console.log(`✅ Retrieved ${randomQuestions.length} questions\n`);

    const results: ValidationResult[] = [];
    let matches = 0;
    let errors = 0;

    for (let i = 0; i < randomQuestions.length; i++) {
      const question = randomQuestions[i];
      const progress = `${i + 1}/${randomQuestions.length}`;
      
      try {
        console.log(`[${progress}] Validating ${question.id}...`);

        // Format choices as A, B, C, D
        const choices = [question.choiceA, question.choiceB, question.choiceC, question.choiceD];
        const choicesText = choices
          .map((choice, idx) => `${String.fromCharCode(65 + idx)}. ${choice}`)
          .join('\n');

        // Create the prompt
        const prompt = `I am taking the SAT. Here is a math question:

${question.stemHtml}

${choicesText}

Which is the correct answer? Respond with only the letter (A, B, C, or D).`;

        // Get OpenAI's response
        const response = await openai.chat.completions.create({
          model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
          messages: [{ role: "user", content: prompt }],
          max_tokens: 10,
          temperature: 0
        });

        const openaiAnswer = response.choices[0].message.content?.trim().toUpperCase().replace(/[^A-D]/g, '') || '';
        const ourAnswer = question.correctChoice?.toUpperCase() || '';
        const isMatch = openaiAnswer === ourAnswer;

        if (isMatch) matches++;

        results.push({
          questionId: question.id || '',
          ourAnswer,
          openaiAnswer,
          matches: isMatch,
          question: question.stemHtml || '',
          choices,
          error: undefined
        });

        console.log(`  Our answer: ${ourAnswer}, OpenAI: ${openaiAnswer} ${isMatch ? '✅' : '❌'}`);

        // Rate limiting - small delay between requests
        if (i < randomQuestions.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

      } catch (error) {
        errors++;
        console.log(`  ❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        
        results.push({
          questionId: question.id || '',
          ourAnswer: question.correctChoice?.toUpperCase() || '',
          openaiAnswer: 'ERROR',
          matches: false,
          question: question.stemHtml || '',
          choices: [question.choiceA, question.choiceB, question.choiceC, question.choiceD],
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // Generate summary report
    console.log(`\n===============================`);
    console.log(`📋 VALIDATION SUMMARY REPORT`);
    console.log(`===============================`);
    console.log(`Total questions validated: ${results.length}`);
    console.log(`Matching answers: ${matches} (${((matches / results.length) * 100).toFixed(1)}%)`);
    console.log(`Mismatched answers: ${results.length - matches - errors} (${(((results.length - matches - errors) / results.length) * 100).toFixed(1)}%)`);
    console.log(`Processing errors: ${errors} (${((errors / results.length) * 100).toFixed(1)}%)`);
    console.log(`Completion time: ${new Date().toLocaleString()}\n`);

    // Show first few mismatches for analysis
    const mismatches = results.filter(r => !r.matches && !r.error);
    if (mismatches.length > 0) {
      console.log(`🔍 FIRST 5 MISMATCHES FOR ANALYSIS:`);
      console.log(`=====================================`);
      mismatches.slice(0, 5).forEach((mismatch, idx) => {
        console.log(`\n${idx + 1}. Question ${mismatch.questionId}:`);
        console.log(`   Question: ${mismatch.question.substring(0, 100)}...`);
        console.log(`   Our Answer: ${mismatch.ourAnswer}`);
        console.log(`   OpenAI Answer: ${mismatch.openaiAnswer}`);
      });
    }

    // Show errors if any
    const errorResults = results.filter(r => r.error);
    if (errorResults.length > 0) {
      console.log(`\n⚠️  PROCESSING ERRORS:`);
      console.log(`=====================`);
      errorResults.slice(0, 5).forEach((error, idx) => {
        console.log(`${idx + 1}. ${error.questionId}: ${error.error}`);
      });
    }

    // Final assessment
    const successRate = (matches / results.length) * 100;
    console.log(`\n🎯 FINAL ASSESSMENT:`);
    console.log(`===================`);
    if (successRate >= 95) {
      console.log(`✅ EXCELLENT: ${successRate.toFixed(1)}% accuracy indicates high-quality answer keys`);
    } else if (successRate >= 90) {
      console.log(`✅ GOOD: ${successRate.toFixed(1)}% accuracy shows solid answer key quality`);
    } else if (successRate >= 80) {
      console.log(`⚠️  FAIR: ${successRate.toFixed(1)}% accuracy suggests some issues remain`);
    } else {
      console.log(`❌ POOR: ${successRate.toFixed(1)}% accuracy indicates significant problems`);
    }

    return results;

  } catch (error) {
    console.error('❌ Validation failed:', error);
    throw error;
  }
}

// Run validation
const sampleSize = parseInt(process.argv[2]) || 250;
validateAnswers(sampleSize)
  .then(() => {
    console.log('\n🏁 Answer validation complete!');
    process.exit(0);
  })
  .catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });
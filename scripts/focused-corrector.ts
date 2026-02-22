import { neon } from '@neondatabase/serverless';
import OpenAI from 'openai';
import * as dotenv from 'dotenv';

dotenv.config();

const sql = neon(process.env.DATABASE_URL!);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

interface Question {
  id: string;
  stem_html: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  correct_choice: string;
}

async function validateQuestion(question: Question): Promise<{ validated: boolean; correctedAnswer?: string }> {
  const prompt = `Here is a SAT question. Please analyze it carefully and determine which answer choice (A, B, C, or D) is mathematically or logically correct.

Question: ${question.stem_html}

A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

Please respond with only the letter of the correct answer: A, B, C, or D`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      max_tokens: 10,
      temperature: 0
    });

    const modelAnswer = response.choices[0].message.content?.trim().toUpperCase();
    
    if (!modelAnswer || !['A', 'B', 'C', 'D'].includes(modelAnswer)) {
      console.log(`Invalid response for question ${question.id}: ${modelAnswer}`);
      return { validated: false };
    }

    const validated = modelAnswer === question.correct_choice;
    
    if (validated) {
      console.log(`✓ Question ${question.id}: Validated (${modelAnswer})`);
      return { validated: true };
    } else {
      console.log(`✗ Question ${question.id}: Corrected ${question.correct_choice} → ${modelAnswer}`);
      return { validated: false, correctedAnswer: modelAnswer };
    }

  } catch (error) {
    console.error(`Error validating question ${question.id}:`, error);
    return { validated: false };
  }
}

async function runFocusedCorrection() {
  console.log('FOCUSED SAT ANSWER CORRECTION');
  console.log('==============================');
  
  // Get next 500 English questions (skip first 500 that were already processed)
  const questions = await sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE correct_choice IS NOT NULL AND section = 'english'
    ORDER BY id
    LIMIT 500 OFFSET 500
  ` as Question[];

  console.log(`Processing ${questions.length} questions with gpt-4o-mini`);
  console.log(`Start time: ${new Date().toLocaleString()}\n`);

  let validated = 0;
  let corrected = 0;
  let errors = 0;

  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    console.log(`[${i + 1}/${questions.length}] Processing question ${question.id}...`);

    const result = await validateQuestion(question);

    if (result.validated) {
      validated++;
    } else if (result.correctedAnswer) {
      // Update the database with corrected answer
      try {
        await sql`
          UPDATE items 
          SET correct_choice = ${result.correctedAnswer}
          WHERE id = ${question.id}
        `;
        corrected++;
        console.log(`  ✅ Updated database: ${question.correct_choice} → ${result.correctedAnswer}`);
      } catch (dbError) {
        console.error(`  ❌ Database update failed for question ${question.id}:`, dbError);
        errors++;
      }
    } else {
      errors++;
    }

    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log('\n==============================');
  console.log('CORRECTION SUMMARY');
  console.log('==============================');
  console.log(`Total processed: ${questions.length}`);
  console.log(`Validated (correct): ${validated}`);
  console.log(`Corrected (updated): ${corrected}`);
  console.log(`Errors: ${errors}`);
  console.log(`Accuracy rate: ${((validated / questions.length) * 100).toFixed(1)}%`);
  console.log(`Correction rate: ${((corrected / questions.length) * 100).toFixed(1)}%`);
  console.log(`End time: ${new Date().toLocaleString()}`);
}

// Run if this file is executed directly
runFocusedCorrection().catch(console.error);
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
  section: string;
}

async function validateQuestion(question: Question): Promise<{ validated: boolean; correctedAnswer?: string; questionId: string }> {
  const prompt = `Here is a SAT ${question.section} question. Please analyze it carefully and determine which answer choice (A, B, C, or D) is mathematically or logically correct.

Question: ${question.stem_html}

A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

Please respond with only the letter of the correct answer: A, B, C, or D`;

  try {
    const model = question.section === 'math' ? 'gpt-4-turbo' : 'gpt-4o-mini';
    const response = await openai.chat.completions.create({
      model, // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      max_tokens: 10,
      temperature: 0
    });

    const modelAnswer = response.choices[0].message.content?.trim().toUpperCase();
    
    if (!modelAnswer || !['A', 'B', 'C', 'D'].includes(modelAnswer)) {
      return { validated: false, questionId: question.id };
    }

    const validated = modelAnswer === question.correct_choice;
    return { 
      validated, 
      correctedAnswer: validated ? undefined : modelAnswer,
      questionId: question.id
    };

  } catch (error) {
    console.error(`Error validating question ${question.id}:`, error);
    return { validated: false, questionId: question.id };
  }
}

async function runTurboCorrection() {
  console.log('🚀 TURBO SAT ANSWER CORRECTION');
  console.log('===============================');
  
  // Get remaining questions (skip first 2000 already processed)
  const questions = await sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice, section
    FROM items 
    WHERE correct_choice IS NOT NULL
    ORDER BY section, id
    LIMIT 14000 OFFSET 2000
  ` as Question[];

  console.log(`Processing ${questions.length} questions with parallel processing`);
  console.log(`Math: ${questions.filter(q => q.section === 'math').length} questions`);
  console.log(`English: ${questions.filter(q => q.section === 'english').length} questions`);
  console.log(`Start time: ${new Date().toLocaleString()}\n`);

  const BATCH_SIZE = 50; // Process 50 questions simultaneously
  let validated = 0;
  let corrected = 0;
  let errors = 0;

  for (let i = 0; i < questions.length; i += BATCH_SIZE) {
    const batch = questions.slice(i, i + BATCH_SIZE);
    console.log(`Processing batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(questions.length / BATCH_SIZE)} (${batch.length} questions)...`);

    try {
      // Process batch in parallel
      const results = await Promise.all(batch.map(validateQuestion));
      
      // Apply corrections to database
      const corrections = results.filter(r => r.correctedAnswer);
      if (corrections.length > 0) {
        await Promise.all(corrections.map(async (correction) => {
          const question = batch.find(q => q.id === correction.questionId)!;
          try {
            await sql`
              UPDATE items 
              SET correct_choice = ${correction.correctedAnswer}
              WHERE id = ${correction.questionId}
            `;
            console.log(`  ✅ ${correction.questionId}: ${question.correct_choice} → ${correction.correctedAnswer}`);
          } catch (dbError) {
            console.error(`  ❌ DB update failed for ${correction.questionId}:`, dbError);
            errors++;
          }
        }));
      }

      // Update counters
      validated += results.filter(r => r.validated).length;
      corrected += corrections.length;
      errors += results.filter(r => !r.validated && !r.correctedAnswer).length;

      console.log(`  Batch complete: ${results.filter(r => r.validated).length} validated, ${corrections.length} corrected, ${results.filter(r => !r.validated && !r.correctedAnswer).length} errors`);
      
    } catch (batchError) {
      console.error(`Batch ${Math.floor(i / BATCH_SIZE) + 1} failed:`, batchError);
      errors += batch.length;
    }

    // Small delay between batches
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log('\n===============================');
  console.log('🚀 TURBO CORRECTION SUMMARY');
  console.log('===============================');
  console.log(`Total processed: ${questions.length}`);
  console.log(`Validated (correct): ${validated}`);
  console.log(`Corrected (updated): ${corrected}`);
  console.log(`Errors: ${errors}`);
  console.log(`Accuracy rate: ${((validated / questions.length) * 100).toFixed(1)}%`);
  console.log(`Correction rate: ${((corrected / questions.length) * 100).toFixed(1)}%`);
  console.log(`End time: ${new Date().toLocaleString()}`);
}

// Run if this file is executed directly
runTurboCorrection().catch(console.error);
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

interface ValidationResult {
  validated: boolean;
  correctedAnswer?: string;
  questionId: string;
  originalAnswer: string;
}

// Rate limiting: OpenAI allows 10,000 RPM for GPT-4o
const MAX_CONCURRENT = 50; // Process 50 questions at once
const BATCH_DELAY = 500; // 0.5 second delay between batches to respect rate limits

async function validateQuestion(question: Question): Promise<ValidationResult> {
  const prompt = `You are taking the SAT ${question.section} test. Read this question carefully and select the best answer.

${question.stem_html}

A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

What is the correct answer? Respond with only the letter (A, B, C, or D) of your choice.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      max_tokens: 5,
      temperature: 0
    });

    const modelAnswer = response.choices[0].message.content?.trim().toUpperCase();
    
    if (!modelAnswer || !['A', 'B', 'C', 'D'].includes(modelAnswer)) {
      return { 
        validated: false, 
        questionId: question.id,
        originalAnswer: question.correct_choice
      };
    }

    const validated = modelAnswer === question.correct_choice;
    return { 
      validated, 
      correctedAnswer: validated ? undefined : modelAnswer,
      questionId: question.id,
      originalAnswer: question.correct_choice
    };

  } catch (error) {
    console.error(`Error validating question ${question.id}:`, error);
    return { 
      validated: false, 
      questionId: question.id,
      originalAnswer: question.correct_choice
    };
  }
}

async function processBatch(questions: Question[], batchIndex: number): Promise<ValidationResult[]> {
  console.log(`Processing mini-batch ${batchIndex + 1}: ${questions.length} questions`);
  
  const promises = questions.map(question => validateQuestion(question));
  const results = await Promise.all(promises);
  
  console.log(`Mini-batch ${batchIndex + 1} completed: ${results.filter(r => r.correctedAnswer).length} corrections needed`);
  
  return results;
}

async function batchUpdateDatabase(corrections: Array<{id: string, newAnswer: string}>): Promise<void> {
  if (corrections.length === 0) return;

  // Update questions one by one in a transaction-like batch
  const promises = corrections.map(correction => 
    sql`UPDATE items SET correct_choice = ${correction.newAnswer} WHERE id = ${correction.id}`
  );
  
  await Promise.all(promises);
  console.log(`✅ Updated ${corrections.length} questions in database`);
}

async function runFastControlledCorrection(batchNumber: number = 1) {
  console.log('🚀 FAST CONTROLLED SAT ANSWER CORRECTION');
  console.log('=======================================');
  console.log(`Concurrency: ${MAX_CONCURRENT} questions per batch`);
  console.log(`Rate limiting: ${BATCH_DELAY}ms delay between batches`);
  
  const offset = (batchNumber - 1) * 1000;
  
  // Get 1000 questions starting from the specified offset
  const questions = await sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice, section
    FROM items 
    WHERE correct_choice IS NOT NULL
    ORDER BY section, id
    LIMIT 1000 OFFSET ${offset}
  ` as Question[];

  if (questions.length === 0) {
    console.log('No more questions to process. All batches completed.');
    return;
  }

  console.log(`Processing Batch ${batchNumber}: ${questions.length} questions`);
  console.log(`Math: ${questions.filter(q => q.section === 'math').length} questions`);
  console.log(`English: ${questions.filter(q => q.section === 'english').length} questions`);
  console.log(`Offset: ${offset} (questions ${offset + 1} to ${offset + questions.length})`);
  console.log(`Start time: ${new Date().toLocaleString()}\n`);

  const startTime = Date.now();
  let validated = 0;
  let corrected = 0;
  let errors = 0;
  const correctionDetails: Array<{id: string, from: string, to: string}> = [];

  // Split questions into mini-batches for concurrent processing
  const miniBatches: Question[][] = [];
  for (let i = 0; i < questions.length; i += MAX_CONCURRENT) {
    miniBatches.push(questions.slice(i, i + MAX_CONCURRENT));
  }

  console.log(`Split into ${miniBatches.length} mini-batches of ~${MAX_CONCURRENT} questions each\n`);

  // Process mini-batches with rate limiting
  for (let i = 0; i < miniBatches.length; i++) {
    const miniBatch = miniBatches[i];
    
    // Process this mini-batch concurrently
    const results = await processBatch(miniBatch, i);
    
    // Collect corrections for batch database update
    const corrections: Array<{id: string, newAnswer: string}> = [];
    
    for (const result of results) {
      if (!result.correctedAnswer && result.validated) {
        validated++;
      } else if (result.correctedAnswer) {
        corrected++;
        corrections.push({
          id: result.questionId,
          newAnswer: result.correctedAnswer
        });
        correctionDetails.push({
          id: result.questionId,
          from: result.originalAnswer,
          to: result.correctedAnswer
        });
        
        // Show first few corrections
        if (corrected <= 10) {
          console.log(`  🔧 ${result.questionId}: ${result.originalAnswer} → ${result.correctedAnswer}`);
        }
      } else {
        errors++;
      }
    }
    
    // Batch update database
    if (corrections.length > 0) {
      try {
        await batchUpdateDatabase(corrections);
      } catch (dbError) {
        console.error(`❌ Batch database update failed:`, dbError);
        errors += corrections.length;
      }
    }
    
    // Progress update
    const processedSoFar = Math.min((i + 1) * MAX_CONCURRENT, questions.length);
    const progressPercent = ((processedSoFar / questions.length) * 100).toFixed(1);
    console.log(`Progress: ${processedSoFar}/${questions.length} (${progressPercent}%) - ✅${validated} 🔧${corrected} ❌${errors}`);
    
    // Rate limiting delay (except for last batch)
    if (i < miniBatches.length - 1) {
      console.log(`Waiting ${BATCH_DELAY}ms for rate limiting...`);
      await new Promise(resolve => setTimeout(resolve, BATCH_DELAY));
    }
  }

  // Final batch results
  const totalTime = Date.now() - startTime;
  const questionsPerSecond = (questions.length / (totalTime / 1000)).toFixed(2);
  const accuracyRate = (validated / questions.length) * 100;
  const correctionRate = (corrected / questions.length) * 100;
  const errorRate = (errors / questions.length) * 100;

  console.log('\n=======================================');
  console.log(`FAST BATCH ${batchNumber} COMPLETION SUMMARY`);
  console.log('=======================================');
  console.log(`Total processed: ${questions.length} in ${(totalTime / 1000).toFixed(1)}s`);
  console.log(`Processing speed: ${questionsPerSecond} questions/second`);
  console.log(`✅ Validated (already correct): ${validated} (${accuracyRate.toFixed(1)}%)`);
  console.log(`🔧 Corrected (updated): ${corrected} (${correctionRate.toFixed(1)}%)`);
  console.log(`❌ Errors: ${errors} (${errorRate.toFixed(1)}%)`);

  if (corrected > 10) {
    console.log(`\n🔧 FIRST 10 CORRECTIONS SHOWN ABOVE`);
    console.log(`Additional ${corrected - 10} corrections applied silently`);
  }

  console.log(`\nBatch ${batchNumber} completed: ${new Date().toLocaleString()}`);
  
  // Check if there are more questions
  const remainingQuestions = await sql`
    SELECT COUNT(*) as count
    FROM items 
    WHERE correct_choice IS NOT NULL
  ` as Array<{count: string}>;
  
  const totalQuestions = parseInt(remainingQuestions[0].count);
  const processedSoFar = batchNumber * 1000;
  
  if (processedSoFar < totalQuestions) {
    const remaining = totalQuestions - processedSoFar;
    const nextBatch = batchNumber + 1;
    console.log(`\n📋 NEXT BATCH INFO:`);
    console.log(`Questions remaining: ${remaining}`);
    console.log(`Next batch: tsx fast-controlled-corrector.ts ${nextBatch}`);
  } else {
    console.log(`\n🎉 ALL BATCHES COMPLETED!`);
    console.log(`Total questions processed across all batches: ${processedSoFar}`);
  }
}

// Main execution
const batchNumber = process.argv[2] ? parseInt(process.argv[2]) : 1;
console.log(`Starting Batch ${batchNumber}...`);
runFastControlledCorrection(batchNumber)
  .then(() => process.exit(0))
  .catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
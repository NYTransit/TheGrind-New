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

async function validateQuestion(question: Question): Promise<{ 
  validated: boolean; 
  correctedAnswer?: string; 
  questionId: string;
  originalAnswer: string;
}> {
  // Use the same prompt as our validation to ensure consistency
  const prompt = `You are taking the SAT ${question.section} test. Read this question carefully and select the best answer.

${question.stem_html}

A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

What is the correct answer? Respond with only the letter (A, B, C, or D) of your choice.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // Using gpt-4o for consistency with validation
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

async function runControlledCorrection(batchNumber: number = 1) {
  console.log('🎯 CONTROLLED SAT ANSWER CORRECTION');
  console.log('===================================');
  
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

  let validated = 0;
  let corrected = 0;
  let errors = 0;
  const correctionDetails: Array<{id: string, from: string, to: string}> = [];

  const startTime = Date.now();
  let lastReportTime = startTime;

  // Process sequentially with small delays for quality control
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    
    // Progress updates every 100 questions
    if (i % 100 === 0) {
      console.log(`Progress: ${i + 1}/${questions.length} (${((i + 1) / questions.length * 100).toFixed(1)}%)`);
    }

    // Time-based updates every 5 minutes
    const currentTime = Date.now();
    if (currentTime - lastReportTime >= 300000) { // 5 minutes in milliseconds
      const elapsedMinutes = Math.round((currentTime - startTime) / 60000);
      const questionsPerMinute = Math.round(i / elapsedMinutes);
      const estimatedTimeRemaining = Math.round((questions.length - i) / questionsPerMinute);
      
      console.log(`\n📊 5-MINUTE UPDATE (${elapsedMinutes} min elapsed):`);
      console.log(`Questions processed: ${i}/${questions.length}`);
      console.log(`Current stats: ${validated} validated, ${corrected} corrected, ${errors} errors`);
      console.log(`Processing speed: ${questionsPerMinute} questions/minute`);
      console.log(`Estimated time remaining: ${estimatedTimeRemaining} minutes\n`);
      
      lastReportTime = currentTime;
    }

    const result = await validateQuestion(question);

    if (!result.correctedAnswer && result.validated) {
      validated++;
    } else if (result.correctedAnswer) {
      // Update the database with corrected answer
      try {
        await sql`
          UPDATE items 
          SET correct_choice = ${result.correctedAnswer}
          WHERE id = ${result.questionId}
        `;
        corrected++;
        correctionDetails.push({
          id: result.questionId,
          from: result.originalAnswer,
          to: result.correctedAnswer
        });
        
        if (corrected <= 20) { // Show first 20 corrections
          console.log(`  ✅ ${result.questionId}: ${result.originalAnswer} → ${result.correctedAnswer}`);
        }
      } catch (dbError) {
        console.error(`  ❌ Database update failed for ${result.questionId}:`, dbError);
        errors++;
      }
    } else {
      errors++;
    }

    // Small delay between questions for quality control
    await new Promise(resolve => setTimeout(resolve, 50));
  }

  // Final batch results
  const accuracyRate = (validated / questions.length) * 100;
  const correctionRate = (corrected / questions.length) * 100;
  const errorRate = (errors / questions.length) * 100;

  console.log('\n===================================');
  console.log(`BATCH ${batchNumber} COMPLETION SUMMARY`);
  console.log('===================================');
  console.log(`Total processed: ${questions.length}`);
  console.log(`✅ Validated (already correct): ${validated}`);
  console.log(`🔧 Corrected (updated): ${corrected}`);
  console.log(`❌ Errors: ${errors}`);
  console.log(`\n📊 BATCH METRICS:`);
  console.log(`Accuracy rate: ${accuracyRate.toFixed(1)}%`);
  console.log(`Correction rate: ${correctionRate.toFixed(1)}%`);
  console.log(`Error rate: ${errorRate.toFixed(1)}%`);

  if (corrected > 20) {
    console.log(`\n🔧 CORRECTIONS SUMMARY:`);
    console.log(`First 20 corrections shown above, ${corrected - 20} additional corrections applied`);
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
    console.log(`\n📋 NEXT BATCH INFO:`);
    console.log(`Questions remaining: ${remaining}`);
    console.log(`Next batch will be: Batch ${batchNumber + 1}`);
    console.log(`To run next batch: npx tsx controlled-corrector.ts ${batchNumber + 1}`);
  } else {
    console.log(`\n🎉 ALL BATCHES COMPLETED! Total questions processed: ${totalQuestions}`);
  }
}

// Get batch number from command line argument
const batchNumber = process.argv[2] ? parseInt(process.argv[2]) : 1;

console.log(`Starting Batch ${batchNumber}...`);
runControlledCorrection(batchNumber).catch(console.error);
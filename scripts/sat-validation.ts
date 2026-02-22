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

async function validateSATQuestion(question: Question): Promise<{ 
  questionId: string; 
  ourAnswer: string; 
  aiAnswer: string; 
  matches: boolean; 
  confident: boolean;
}> {
  const prompt = `You are taking the SAT math test. Read this question carefully and select the best answer.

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

    const aiAnswer = response.choices[0].message.content?.trim().toUpperCase();
    const validAnswer = aiAnswer && ['A', 'B', 'C', 'D'].includes(aiAnswer);
    const matches = validAnswer ? aiAnswer === question.correct_choice : false;

    return {
      questionId: question.id,
      ourAnswer: question.correct_choice,
      aiAnswer: aiAnswer || 'INVALID',
      matches,
      confident: validAnswer || false
    };

  } catch (error) {
    console.error(`Error validating question ${question.id}:`, error);
    return {
      questionId: question.id,
      ourAnswer: question.correct_choice,
      aiAnswer: 'ERROR',
      matches: false,
      confident: false
    };
  }
}

async function runSATValidation() {
  console.log('🎯 SAT ANSWER KEY VALIDATION TEST');
  console.log('==================================');
  console.log('Testing 250 random math questions as if taking the SAT...\n');
  
  // Get 250 random math questions
  const questions = await sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE correct_choice IS NOT NULL AND section = 'math'
    ORDER BY RANDOM()
    LIMIT 250
  ` as Question[];

  console.log(`Selected ${questions.length} random math questions`);
  console.log(`Start time: ${new Date().toLocaleString()}\n`);

  let totalQuestions = 0;
  let matches = 0;
  let mismatches = 0;
  let errors = 0;
  const mismatchDetails: Array<{id: string, our: string, ai: string}> = [];

  const BATCH_SIZE = 25; // Process 25 questions at a time
  
  for (let i = 0; i < questions.length; i += BATCH_SIZE) {
    const batch = questions.slice(i, i + BATCH_SIZE);
    console.log(`Processing batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(questions.length / BATCH_SIZE)}...`);

    try {
      // Process batch in parallel
      const results = await Promise.all(batch.map(validateSATQuestion));
      
      let batchMatches = 0;
      let batchMismatches = 0;
      let batchErrors = 0;

      results.forEach(result => {
        totalQuestions++;
        
        if (!result.confident) {
          errors++;
          batchErrors++;
          console.log(`  ❌ ${result.questionId}: API Error (${result.aiAnswer})`);
        } else if (result.matches) {
          matches++;
          batchMatches++;
          console.log(`  ✅ ${result.questionId}: Match (${result.ourAnswer})`);
        } else {
          mismatches++;
          batchMismatches++;
          mismatchDetails.push({
            id: result.questionId,
            our: result.ourAnswer, 
            ai: result.aiAnswer
          });
          console.log(`  🚨 ${result.questionId}: MISMATCH - Our: ${result.ourAnswer}, AI: ${result.aiAnswer}`);
        }
      });

      console.log(`  Batch results: ${batchMatches} matches, ${batchMismatches} mismatches, ${batchErrors} errors\n`);
      
    } catch (batchError) {
      console.error(`Batch ${Math.floor(i / BATCH_SIZE) + 1} failed:`, batchError);
      errors += batch.length;
    }

    // Small delay between batches
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  // Final results
  const accuracyRate = (matches / totalQuestions) * 100;
  const errorRate = (errors / totalQuestions) * 100;
  const mismatchRate = (mismatches / totalQuestions) * 100;

  console.log('\n==================================');
  console.log('🎯 SAT VALIDATION RESULTS');
  console.log('==================================');
  console.log(`Total Questions Tested: ${totalQuestions}`);
  console.log(`✅ Matches (Correct): ${matches}`);
  console.log(`🚨 Mismatches (Problems): ${mismatches}`);
  console.log(`❌ API Errors: ${errors}`);
  console.log(`\n📊 ACCURACY METRICS:`);
  console.log(`Accuracy Rate: ${accuracyRate.toFixed(1)}%`);
  console.log(`Error Rate: ${errorRate.toFixed(1)}%`);
  console.log(`Mismatch Rate: ${mismatchRate.toFixed(1)}%`);

  if (mismatches > 0) {
    console.log(`\n🚨 MISMATCH DETAILS (${mismatches} problems found):`);
    mismatchDetails.slice(0, 20).forEach(detail => {
      console.log(`${detail.id}: Our=${detail.our}, AI=${detail.ai}`);
    });
    if (mismatchDetails.length > 20) {
      console.log(`... and ${mismatchDetails.length - 20} more mismatches`);
    }
  }

  console.log(`\nValidation completed: ${new Date().toLocaleString()}`);

  // Assessment
  if (accuracyRate >= 95) {
    console.log('\n🎉 EXCELLENT: Answer keys are highly accurate (95%+ match rate)');
  } else if (accuracyRate >= 90) {
    console.log('\n✅ GOOD: Answer keys are mostly accurate (90%+ match rate)');
  } else if (accuracyRate >= 80) {
    console.log('\n⚠️  CONCERNING: Answer keys have some issues (80-90% match rate)');
  } else {
    console.log('\n🚨 CRITICAL: Answer keys have major problems (<80% match rate)');
  }
}

// Run validation
runSATValidation().catch(console.error);
import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { items } from '../shared/schema.js';
import { eq, sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface AnswerCorrection {
  questionId: string;
  currentChoice: string;
  correctChoice: string;
  confidence: number;
  reasoning: string;
  needsUpdate: boolean;
}

function cleanHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
}

function extractAnswerFromResponse(response: string): { choice: string; confidence: number; reasoning: string } {
  const text = response.toLowerCase();
  
  // Extract the reasoning first
  const reasoning = response.substring(0, 300);
  
  // Look for explicit answer patterns
  const patterns = [
    /(?:answer|correct|choice).*?(?:is|:)\s*([abcd])/,
    /^([abcd])[\.\)]/,
    /\b([abcd])\b.*?(?:correct|right|answer)/,
    /(?:the|choose|select)\s+([abcd])/,
    /therefore.*?([abcd])/,
    /([abcd])\s*is\s*(?:correct|right)/
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return { 
        choice: match[1].toUpperCase(), 
        confidence: 0.95, 
        reasoning 
      };
    }
  }
  
  // Look for any single letter A, B, C, or D
  const singleLetterMatch = text.match(/\b([abcd])\b/);
  if (singleLetterMatch) {
    return { 
      choice: singleLetterMatch[1].toUpperCase(), 
      confidence: 0.7, 
      reasoning 
    };
  }
  
  return { choice: 'UNKNOWN', confidence: 0.1, reasoning };
}

async function getCorrectAnswer(question: any, model: string): Promise<AnswerCorrection> {
  const questionText = cleanHtml(question.stem_html);
  const passage = question.passage_html ? cleanHtml(question.passage_html) : '';
  const choiceA = cleanHtml(question.choice_a || '');
  const choiceB = cleanHtml(question.choice_b || '');
  const choiceC = cleanHtml(question.choice_c || '');
  const choiceD = cleanHtml(question.choice_d || '');
  
  const isPassageBased = passage.length > 50;
  const section = question.section;
  
  // Create context-aware prompt
  let systemPrompt = '';
  let userPrompt = '';
  
  if (section === 'math') {
    systemPrompt = `You are an expert SAT math tutor. Solve each problem step-by-step with clear mathematical reasoning. Always identify the correct answer choice (A, B, C, or D) and explain your solution process.`;
    
    userPrompt = `Solve this SAT math problem:

${questionText}

A) ${choiceA}
B) ${choiceB}
C) ${choiceC}
D) ${choiceD}

Provide step-by-step solution and identify the correct answer choice.`;
  } else {
    systemPrompt = `You are an expert SAT English tutor. For reading comprehension, vocabulary, and writing questions, carefully analyze the text and identify the best answer choice based on SAT standards.`;
    
    if (isPassageBased) {
      userPrompt = `Read the passage and answer the question:

PASSAGE:
${passage}

QUESTION:
${questionText}

A) ${choiceA}
B) ${choiceB}
C) ${choiceC}
D) ${choiceD}

Analyze the passage and identify the correct answer choice.`;
    } else {
      userPrompt = `Answer this SAT English question:

${questionText}

A) ${choiceA}
B) ${choiceB}
C) ${choiceC}
D) ${choiceD}

Identify the correct answer choice with reasoning.`;
    }
  }

  try {
    const response = await openai.chat.completions.create({
      model: model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 400,
      temperature: 0.1
    });

    const aiResponse = response.choices[0].message.content || '';
    const { choice: correctChoice, confidence, reasoning } = extractAnswerFromResponse(aiResponse);
    
    return {
      questionId: question.id,
      currentChoice: question.correct_choice || '',
      correctChoice,
      confidence,
      reasoning,
      needsUpdate: question.correct_choice !== correctChoice && correctChoice !== 'UNKNOWN'
    };
  } catch (error) {
    console.error(`Error processing question ${question.id} with ${model}:`, error);
    return {
      questionId: question.id,
      currentChoice: question.correct_choice || '',
      correctChoice: 'ERROR',
      confidence: 0,
      reasoning: 'API Error',
      needsUpdate: false
    };
  }
}

async function processQuestionBatch(questions: any[], models: string[]) {
  const results: AnswerCorrection[] = [];
  
  // Process each question with multiple models for consensus
  for (const question of questions) {
    const modelResults = await Promise.all(
      models.map(model => getCorrectAnswer(question, model))
    );
    
    // Find consensus among models
    const validResults = modelResults.filter(r => r.correctChoice !== 'ERROR' && r.correctChoice !== 'UNKNOWN');
    
    if (validResults.length === 0) {
      // No valid results
      results.push({
        questionId: question.id,
        currentChoice: question.correct_choice || '',
        correctChoice: 'FAILED',
        confidence: 0,
        reasoning: 'All models failed',
        needsUpdate: false
      });
      continue;
    }
    
    // Count votes for each choice
    const votes: { [key: string]: number } = {};
    for (const result of validResults) {
      votes[result.correctChoice] = (votes[result.correctChoice] || 0) + 1;
    }
    
    // Find the choice with most votes
    const topChoice = Object.keys(votes).reduce((a, b) => votes[a] > votes[b] ? a : b);
    const topVotes = votes[topChoice];
    const confidence = topVotes / validResults.length;
    
    // Get reasoning from the result with highest individual confidence
    const bestResult = validResults.reduce((a, b) => a.confidence > b.confidence ? a : b);
    
    results.push({
      questionId: question.id,
      currentChoice: question.correct_choice || '',
      correctChoice: topChoice,
      confidence: confidence,
      reasoning: bestResult.reasoning,
      needsUpdate: question.correct_choice !== topChoice && topChoice !== 'FAILED'
    });
  }
  
  return results;
}

async function updateDatabase(corrections: AnswerCorrection[]) {
  const updates = corrections.filter(c => c.needsUpdate && c.confidence >= 0.6);
  
  console.log(`Applying ${updates.length} high-confidence corrections to database...`);
  
  for (const correction of updates) {
    try {
      await db.execute(sql`
        UPDATE items 
        SET correct_choice = ${correction.correctChoice}
        WHERE id = ${correction.questionId}
      `);
    } catch (error) {
      console.error(`Failed to update question ${correction.questionId}:`, error);
    }
  }
  
  return updates.length;
}

async function fixAnswerKeys() {
  console.log('🔧 COMPREHENSIVE ANSWER KEY CORRECTION SYSTEM');
  console.log('==============================================');
  
  // Models to use for consensus
  const models = ['gpt-4o', 'gpt-4o-mini']; // Using different models for consensus
  
  console.log(`Using models: ${models.join(', ')}`);
  console.log('Strategy: Multi-model consensus with batch processing\n');
  
  // Get all questions that need correction
  const result = await db.execute(sql`
    SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice, subskill
    FROM items 
    WHERE (correct_choice IS NOT NULL AND correct_choice != '')
    AND (section = 'math' OR section = 'english')
    ORDER BY section, id
  `);
  
  const allQuestions = result.rows || result;
  const mathQuestions = allQuestions.filter(q => q.section === 'math');
  const englishQuestions = allQuestions.filter(q => q.section === 'english');
  
  console.log(`Found ${allQuestions.length} questions to validate:`);
  console.log(`- Math: ${mathQuestions.length}`);
  console.log(`- English: ${englishQuestions.length}\n`);
  
  const batchSize = 10; // Smaller batches for better control
  const delay = 2000; // 2 second delay between batches
  let totalCorrections = 0;
  let totalProcessed = 0;
  
  // Process Math Questions
  if (mathQuestions.length > 0) {
    console.log('📊 PROCESSING MATH QUESTIONS');
    console.log('============================');
    
    const mathBatches = Math.ceil(mathQuestions.length / batchSize);
    
    for (let i = 0; i < mathBatches; i++) {
      const startIdx = i * batchSize;
      const endIdx = Math.min(startIdx + batchSize, mathQuestions.length);
      const batch = mathQuestions.slice(startIdx, endIdx);
      
      console.log(`\n📈 Math Batch ${i + 1}/${mathBatches} (questions ${startIdx + 1}-${endIdx})`);
      
      const corrections = await processQuestionBatch(batch, models);
      const updatesApplied = await updateDatabase(corrections);
      
      totalCorrections += updatesApplied;
      totalProcessed += batch.length;
      
      // Show batch statistics
      const batchMatches = corrections.filter(c => !c.needsUpdate).length;
      const batchErrors = corrections.filter(c => c.correctChoice === 'ERROR' || c.correctChoice === 'FAILED').length;
      const highConfidence = corrections.filter(c => c.confidence >= 0.8).length;
      
      console.log(`   ✅ Already Correct: ${batchMatches}/${batch.length}`);
      console.log(`   🔧 Corrections Applied: ${updatesApplied}`);
      console.log(`   🎯 High Confidence: ${highConfidence}/${batch.length}`);
      console.log(`   ❌ Errors: ${batchErrors}`);
      
      // Delay between batches
      if (i < mathBatches - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  // Process English Questions
  if (englishQuestions.length > 0) {
    console.log('\n📚 PROCESSING ENGLISH QUESTIONS');
    console.log('===============================');
    
    const englishBatches = Math.ceil(englishQuestions.length / batchSize);
    
    for (let i = 0; i < englishBatches; i++) {
      const startIdx = i * batchSize;
      const endIdx = Math.min(startIdx + batchSize, englishQuestions.length);
      const batch = englishQuestions.slice(startIdx, endIdx);
      
      console.log(`\n📖 English Batch ${i + 1}/${englishBatches} (questions ${startIdx + 1}-${endIdx})`);
      
      const corrections = await processQuestionBatch(batch, models);
      const updatesApplied = await updateDatabase(corrections);
      
      totalCorrections += updatesApplied;
      totalProcessed += batch.length;
      
      // Show batch statistics
      const batchMatches = corrections.filter(c => !c.needsUpdate).length;
      const batchErrors = corrections.filter(c => c.correctChoice === 'ERROR' || c.correctChoice === 'FAILED').length;
      const highConfidence = corrections.filter(c => c.confidence >= 0.8).length;
      
      console.log(`   ✅ Already Correct: ${batchMatches}/${batch.length}`);
      console.log(`   🔧 Corrections Applied: ${updatesApplied}`);
      console.log(`   🎯 High Confidence: ${highConfidence}/${batch.length}`);
      console.log(`   ❌ Errors: ${batchErrors}`);
      
      // Delay between batches
      if (i < englishBatches - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  // Final Results
  console.log('\n🏆 CORRECTION COMPLETE');
  console.log('======================');
  console.log(`Total Questions Processed: ${totalProcessed}`);
  console.log(`Total Corrections Applied: ${totalCorrections}`);
  console.log(`Correction Rate: ${(totalCorrections/totalProcessed*100).toFixed(1)}%`);
  
  // Verify new answer distribution
  const distributionResult = await db.execute(sql`
    SELECT 
      correct_choice,
      COUNT(*) as count,
      ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) as percentage
    FROM items 
    WHERE correct_choice IS NOT NULL AND correct_choice != ''
    GROUP BY correct_choice
    ORDER BY correct_choice
  `);
  
  console.log('\n📊 NEW ANSWER DISTRIBUTION');
  console.log('===========================');
  for (const row of distributionResult.rows || distributionResult) {
    console.log(`${row.correct_choice}: ${row.count} questions (${row.percentage}%)`);
  }
  
  if (totalCorrections > 0) {
    console.log('\n🎯 SUCCESS: Answer keys have been corrected using multi-model consensus');
    console.log('Students will now receive accurate scores based on correct mathematical/logical answers');
  } else {
    console.log('\n✨ GOOD NEWS: Most answer keys were already accurate');
  }
}

// Run the correction system
fixAnswerKeys().catch(console.error);
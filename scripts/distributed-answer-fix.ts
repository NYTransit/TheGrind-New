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

// Models to distribute work across - checking availability first
const POTENTIAL_MODELS = [
  'gpt-4o',           // Known working
  'gpt-4o-mini',      // Known working
  'gpt-4-turbo',      // Fallback
  'gpt-3.5-turbo',    // Fallback
];

// Test model availability
async function getAvailableModels(): Promise<string[]> {
  const availableModels = [];
  
  for (const model of POTENTIAL_MODELS) {
    try {
      await openai.chat.completions.create({
        model,
        messages: [{ role: 'user', content: 'Test' }],
        max_tokens: 1
      });
      availableModels.push(model);
      console.log(`✅ Model available: ${model}`);
    } catch (error) {
      console.log(`❌ Model unavailable: ${model}`);
    }
  }
  
  return availableModels;
}

function cleanHtml(html: string): string {
  return html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';
}

function extractAnswer(response: string): { choice: string; confidence: number } {
  const text = response.toLowerCase();
  const patterns = [
    /(?:answer|correct|choice).*?(?:is|:)\s*([abcd])/,
    /^([abcd])[\.\)]/,
    /\b([abcd])\b.*?(?:correct|right)/,
    /therefore.*?([abcd])/
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return { choice: match[1].toUpperCase(), confidence: 0.9 };
    }
  }
  
  const singleMatch = text.match(/\b([abcd])\b/);
  return singleMatch 
    ? { choice: singleMatch[1].toUpperCase(), confidence: 0.7 }
    : { choice: 'UNKNOWN', confidence: 0.1 };
}

async function getAnswerWithModel(question: any, model: string): Promise<{correct: string, confidence: number, model: string}> {
  const questionText = cleanHtml(question.stem_html);
  const passage = cleanHtml(question.passage_html);
  const choices = [
    `A) ${cleanHtml(question.choice_a)}`,
    `B) ${cleanHtml(question.choice_b)}`,
    `C) ${cleanHtml(question.choice_c)}`,
    `D) ${cleanHtml(question.choice_d)}`
  ].join('\n');
  
  const isPassage = passage.length > 50;
  const isMath = question.section === 'math';
  
  const systemPrompt = isMath 
    ? "Expert SAT math solver. Solve step-by-step and identify correct choice."
    : "Expert SAT English analyst. Analyze carefully and identify correct choice.";
  
  const userPrompt = isPassage 
    ? `PASSAGE:\n${passage}\n\nQUESTION:\n${questionText}\n\n${choices}\n\nCorrect answer:`
    : `${questionText}\n\n${choices}\n\nCorrect answer:`;

  try {
    const response = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 150,
      temperature: 0
    });

    const { choice, confidence } = extractAnswer(response.choices[0].message.content || '');
    return { correct: choice, confidence, model };
  } catch (error) {
    return { correct: 'ERROR', confidence: 0, model };
  }
}

async function processQuestionWithConsensus(question: any, models: string[]): Promise<{
  id: string,
  currentChoice: string,
  bestChoice: string,
  consensus: number,
  needsUpdate: boolean,
  modelVotes: { [key: string]: string[] }
}> {
  
  // Get answers from all available models
  const modelResults = await Promise.all(
    models.map(model => getAnswerWithModel(question, model))
  );
  
  // Count votes for each choice
  const votes: { [key: string]: number } = {};
  const modelVotes: { [key: string]: string[] } = { A: [], B: [], C: [], D: [] };
  
  modelResults.forEach(result => {
    if (result.correct !== 'ERROR' && result.correct !== 'UNKNOWN') {
      votes[result.correct] = (votes[result.correct] || 0) + 1;
      if (modelVotes[result.correct]) {
        modelVotes[result.correct].push(result.model);
      }
    }
  });
  
  // Find the choice with most votes
  const totalValidVotes = Object.values(votes).reduce((a, b) => a + b, 0);
  if (totalValidVotes === 0) {
    return {
      id: question.id,
      currentChoice: question.correct_choice,
      bestChoice: 'FAILED',
      consensus: 0,
      needsUpdate: false,
      modelVotes
    };
  }
  
  const bestChoice = Object.keys(votes).reduce((a, b) => votes[a] > votes[b] ? a : b);
  const consensus = votes[bestChoice] / totalValidVotes;
  
  return {
    id: question.id,
    currentChoice: question.correct_choice,
    bestChoice,
    consensus,
    needsUpdate: question.correct_choice !== bestChoice && consensus >= 0.6,
    modelVotes
  };
}

async function processBatchDistributed(questions: any[], models: string[]) {
  console.log(`   🔄 Processing ${questions.length} questions with ${models.length} models`);
  
  const results = await Promise.all(
    questions.map(question => processQuestionWithConsensus(question, models))
  );
  
  // Apply updates for high-consensus corrections
  const corrections = [];
  for (const result of results) {
    if (result.needsUpdate) {
      corrections.push(result);
      
      // Update database immediately
      await db.execute(sql`
        UPDATE items SET correct_choice = ${result.bestChoice} WHERE id = ${result.id}
      `);
    }
  }
  
  return {
    processed: results.length,
    corrections: corrections.length,
    highConsensus: results.filter(r => r.consensus >= 0.8).length,
    failed: results.filter(r => r.bestChoice === 'FAILED').length,
    correctionDetails: corrections
  };
}

async function distributedAnswerFix() {
  console.log('🌐 DISTRIBUTED ANSWER KEY CORRECTION SYSTEM');
  console.log('===========================================');
  
  // Get available models
  console.log('Testing model availability...');
  const availableModels = await getAvailableModels();
  
  if (availableModels.length === 0) {
    console.log('❌ No models available. Check API key and connection.');
    return;
  }
  
  console.log(`\n✅ Using ${availableModels.length} models: ${availableModels.join(', ')}`);
  console.log('Strategy: Multi-model consensus with distributed processing\n');
  
  let totalProcessed = 0;
  let totalCorrections = 0;
  let totalHighConsensus = 0;
  const batchSize = 15; // Smaller batches for multi-model processing
  
  // Process in chunks to manage memory and rate limits
  const chunkSize = 1000;
  
  while (totalProcessed < 16101) {
    // Get next chunk
    const result = await db.execute(sql`
      SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice
      FROM items 
      WHERE correct_choice IS NOT NULL AND correct_choice != ''
      ORDER BY section, id
      LIMIT ${chunkSize}
      OFFSET ${totalProcessed}
    `);
    
    const questions = result.rows || result;
    if (questions.length === 0) break;
    
    console.log(`\n📦 CHUNK ${Math.floor(totalProcessed/chunkSize) + 1}: Questions ${totalProcessed + 1}-${totalProcessed + questions.length}`);
    
    // Process chunk in batches
    const batches = Math.ceil(questions.length / batchSize);
    let chunkCorrections = 0;
    let chunkHighConsensus = 0;
    
    for (let i = 0; i < batches; i++) {
      const start = i * batchSize;
      const end = Math.min(start + batchSize, questions.length);
      const batch = questions.slice(start, end);
      
      const batchResult = await processBatchDistributed(batch, availableModels);
      
      chunkCorrections += batchResult.corrections;
      chunkHighConsensus += batchResult.highConsensus;
      
      // Progress update every 10 batches
      if ((i + 1) % 10 === 0 || i === batches - 1) {
        const progress = ((totalProcessed + end) / 16101 * 100).toFixed(1);
        console.log(`   📊 Batch ${i + 1}/${batches} | Progress: ${progress}% | Corrections: ${chunkCorrections} | High Consensus: ${chunkHighConsensus}`);
      }
      
      // Rate limiting pause
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    totalProcessed += questions.length;
    totalCorrections += chunkCorrections;
    totalHighConsensus += chunkHighConsensus;
    
    console.log(`   ✅ Chunk Complete: ${chunkCorrections} corrections (${chunkHighConsensus} high consensus)`);
    console.log(`   📈 Running Total: ${totalCorrections} corrections | Error Rate: ${(totalCorrections/totalProcessed*100).toFixed(1)}%`);
    
    // Break if fewer questions than requested (end of dataset)
    if (questions.length < chunkSize) break;
    
    // Longer pause between chunks
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  // Final statistics
  console.log('\n🏆 DISTRIBUTED CORRECTION COMPLETE');
  console.log('===================================');
  console.log(`Total Questions Processed: ${totalProcessed}`);
  console.log(`Total Corrections Applied: ${totalCorrections}`);
  console.log(`High Consensus Corrections: ${totalHighConsensus}`);
  console.log(`Overall Error Rate: ${(totalCorrections/totalProcessed*100).toFixed(1)}%`);
  console.log(`Models Used: ${availableModels.join(', ')}`);
  
  // Get final answer distribution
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
  
  console.log('\n📊 FINAL ANSWER DISTRIBUTION');
  console.log('=============================');
  for (const row of distributionResult.rows || distributionResult) {
    console.log(`${row.correct_choice}: ${row.count} questions (${row.percentage}%)`);
  }
  
  console.log('\n🎯 SUCCESS: Multi-model consensus applied to ensure answer accuracy!');
  
  return {
    processed: totalProcessed,
    corrected: totalCorrections,
    highConsensus: totalHighConsensus,
    models: availableModels
  };
}

distributedAnswerFix().catch(console.error);
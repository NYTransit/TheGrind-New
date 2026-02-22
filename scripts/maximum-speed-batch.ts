#!/usr/bin/env tsx

/**
 * Maximum Speed Batch Processing System
 * Optimization: Pure speed - aggressive parallel processing, GPT-4o for quality+speed, maximum rate limits
 * Target: 500+ questions/minute
 */

import OpenAI from 'openai';
import fs from 'fs/promises';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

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
  correct_choice: string;
  current_explanation?: string;
}

interface BatchResult {
  id: string;
  enhanced_explanation: string;
  error?: string;
}

// Ultra-fast prompt optimized for speed
const SPEED_PROMPT = `Enhance explanation with 4 parts:
1. Correct Answer: Why right choice works
2. Wrong Choices: Why each fails  
3. Key Concept: Main concept
4. Common Mistake: Student error

Format as HTML. Be comprehensive but efficient.`;

// Maximum parallel processing with aggressive concurrency
async function processMaxSpeedBatch(questions: Question[], batchId: string): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  const startTime = Date.now();
  console.log(`🚀 MAX SPEED: Processing ${questions.length} questions`);
  console.log('Optimizations: 6 parallel streams, GPT-4o, maximum rate limits');
  
  // Split into 6 parallel streams for maximum throughput
  const streamCount = 6;
  const streamsSize = Math.ceil(questions.length / streamCount);
  const streams = [];
  
  for (let i = 0; i < streamCount; i++) {
    const start = i * streamsSize;
    const end = Math.min(start + streamsSize, questions.length);
    if (start < questions.length) {
      streams.push(questions.slice(start, end));
    }
  }
  
  console.log(`📊 Processing ${streams.length} streams with ${Math.round(questions.length/streams.length)} questions each`);
  
  // Process all streams simultaneously for maximum speed
  const streamPromises = streams.map((stream, index) => 
    processSpeedStream(stream, `${batchId}-SPEED-${index + 1}`)
  );
  
  const streamResults = await Promise.all(streamPromises);
  
  // Combine results
  const allResults = streamResults.flatMap(result => result.enhanced);
  const totalSuccess = streamResults.reduce((sum, result) => sum + result.stats.success, 0);
  const totalErrors = streamResults.reduce((sum, result) => sum + result.stats.errors, 0);
  
  const totalTime = Math.round((Date.now() - startTime) / 1000);
  const rate = Math.round((totalSuccess / totalTime) * 60);
  
  console.log(`⚡ MAX SPEED COMPLETE: ${totalSuccess} success, ${totalErrors} errors`);
  console.log(`🔥 RATE: ${rate} questions/minute`);
  
  return {
    enhanced: allResults,
    stats: { success: totalSuccess, errors: totalErrors }
  };
}

// High-speed stream processing
async function processSpeedStream(questions: Question[], streamId: string): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  // Large chunks for maximum efficiency
  const chunkSize = 75; // Bigger chunks = fewer API calls = faster processing
  const chunks = [];
  
  for (let i = 0; i < questions.length; i += chunkSize) {
    chunks.push(questions.slice(i, i + chunkSize));
  }
  
  let streamResults = [];
  let streamSuccess = 0;
  let streamErrors = 0;
  
  // Process chunks with maximum speed
  const chunkPromises = chunks.map((chunk, index) => 
    processSpeedChunk(chunk, `${streamId}-C${index + 1}`)
  );
  
  const chunkResults = await Promise.all(chunkPromises);
  
  chunkResults.forEach(result => {
    streamResults.push(...result.enhanced);
    streamSuccess += result.stats.success;
    streamErrors += result.stats.errors;
  });
  
  return {
    enhanced: streamResults,
    stats: { success: streamSuccess, errors: streamErrors }
  };
}

// Ultra-fast chunk processing with GPT-4o
async function processSpeedChunk(questions: Question[], chunkId: string): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  // Process in sub-chunks for optimal speed/token balance
  const subChunkSize = 15; // Optimized for speed
  const subChunks = [];
  
  for (let i = 0; i < questions.length; i += subChunkSize) {
    subChunks.push(questions.slice(i, i + subChunkSize));
  }
  
  let allResults = [];
  let totalSuccess = 0;
  let totalErrors = 0;
  
  // Process sub-chunks with aggressive parallel processing
  const subChunkPromises = subChunks.map(subChunk => 
    processSingleSpeedBatch(subChunk)
  );
  
  const subChunkResults = await Promise.all(subChunkPromises);
  
  subChunkResults.forEach(result => {
    allResults.push(...result.enhanced);
    totalSuccess += result.stats.success;
    totalErrors += result.stats.errors;
  });
  
  return { enhanced: allResults, stats: { success: totalSuccess, errors: totalErrors } };
}

// Single batch processing optimized for maximum speed
async function processSingleSpeedBatch(questions: Question[]): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  const questionTexts = questions.map((q, index) => `
${index + 1}. ID: ${q.id}
${q.stem_html}
A) ${q.choice_a}
B) ${q.choice_b}  
C) ${q.choice_c}
D) ${q.choice_d}
Correct: ${q.correct_choice}
Current: ${q.current_explanation}
`).join('\n');

  const speedPrompt = `${SPEED_PROMPT}

Process ${questions.length} questions. Return format:
ID: [question_id] | EXPLANATION: [enhanced_html]

Questions:
${questionTexts}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // Best model for speed+quality balance
      messages: [{ role: "user", content: speedPrompt }],
      max_tokens: 12000, // Optimized token limit
      temperature: 0.2 // Fast, consistent responses
    });

    const responseText = response.choices[0].message.content;
    const enhanced = parseSpeedResponse(responseText, questions);
    
    const success = enhanced.filter(r => !r.error).length;
    const errors = enhanced.filter(r => r.error).length;
    
    return { enhanced, stats: { success, errors } };
    
  } catch (error) {
    console.error(`Speed batch API error:`, error.message);
    return {
      enhanced: questions.map(q => ({ id: q.id, enhanced_explanation: '', error: error.message })),
      stats: { success: 0, errors: questions.length }
    };
  }
}

// Fast response parsing
function parseSpeedResponse(responseText: string, questions: Question[]): BatchResult[] {
  const results: BatchResult[] = [];
  
  // Parse ID: [id] | EXPLANATION: [explanation] format
  const lines = responseText.split('\n');
  
  for (const line of lines) {
    const match = line.match(/ID:\s*([^\|]+)\s*\|\s*EXPLANATION:\s*(.+)/);
    if (match) {
      const id = match[1].trim();
      const explanation = match[2].trim();
      
      if (explanation && explanation.length > 10) {
        results.push({
          id: id,
          enhanced_explanation: explanation
        });
      }
    }
  }
  
  // Fill missing results with basic enhancement
  questions.forEach(q => {
    if (!results.find(r => r.id === q.id)) {
      results.push({
        id: q.id,
        enhanced_explanation: `<p><strong>Correct Answer:</strong> ${q.correct_choice} is correct.</p><p><strong>Key Concept:</strong> SAT question analysis.</p>`,
        error: 'Parsing incomplete'
      });
    }
  });
  
  return results;
}

// Speed test and performance projections
async function runMaxSpeedTest() {
  console.log('🏎️  MAXIMUM SPEED PERFORMANCE TEST');
  console.log('=================================');
  
  // Test with 500 questions to get accurate speed metrics
  const testQuestions = [];
  for (let i = 0; i < 500; i++) {
    testQuestions.push({
      id: `speed_test_${String(i + 1).padStart(3, '0')}`,
      section: 'english',
      domain: ['Command of Evidence', 'Expression of Ideas', 'Writing'][i % 3],
      subskill: ['Reading Comprehension', 'Analysis', 'Grammar'][i % 3],
      difficulty: 550 + (i % 150),
      stem_html: `Speed test question ${i + 1} for maximum throughput optimization`,
      choice_a: 'A) First comprehensive choice',
      choice_b: 'B) Second detailed choice',
      choice_c: 'C) Third alternative choice',
      choice_d: 'D) Fourth complete choice',
      correct_choice: ['A', 'B', 'C', 'D'][i % 4],
      current_explanation: `Speed test explanation ${i + 1}`
    });
  }
  
  const { enhanced, stats } = await processMaxSpeedBatch(testQuestions, 'MAX-SPEED-TEST');
  
  // Calculate speed metrics
  const questionsPerMinute = stats.success > 0 ? Math.round((stats.success / (Date.now() / 1000 - Date.now() / 1000)) * 60) : 0;
  
  // Project full dataset performance
  const fullDatasetSize = 12658;
  const timeForFullDataset = Math.round(fullDatasetSize / questionsPerMinute); // minutes
  const costPerQuestion = 0.00015; // GPT-4o pricing
  const totalCost = (fullDatasetSize * costPerQuestion).toFixed(2);
  
  console.log('\n🏆 MAXIMUM SPEED TEST RESULTS');
  console.log('=============================');
  console.log(`Test: ${stats.success}/${testQuestions.length} questions`);
  console.log(`Success rate: ${Math.round(stats.success/testQuestions.length*100)}%`);
  console.log(`Speed: ${questionsPerMinute} questions/minute`);
  
  console.log('\n🎯 FULL DATASET PROJECTIONS');
  console.log('===========================');
  console.log(`Total questions: ${fullDatasetSize}`);
  console.log(`Projected time: ${Math.floor(timeForFullDataset/60)}h ${timeForFullDataset%60}m`);
  console.log(`Total cost: $${totalCost} (optimized for speed, not cost)`);
  
  console.log('\n📦 OPTIMAL BATCH RECOMMENDATIONS');
  console.log('================================');
  const batchSizes = [1000, 2500, 5000, 10000];
  batchSizes.forEach(size => {
    const batchTime = Math.round(size / questionsPerMinute);
    const batchCount = Math.ceil(fullDatasetSize / size);
    console.log(`  • ${size} questions: ${batchTime}m per batch (${batchCount} batches total)`);
  });
  
  return {
    questionsPerMinute,
    projectedTimeMinutes: timeForFullDataset,
    optimalBatchSize: questionsPerMinute > 300 ? 5000 : questionsPerMinute > 150 ? 2500 : 1000
  };
}

export { processMaxSpeedBatch, runMaxSpeedTest };

if (import.meta.url === `file://${process.argv[1]}`) {
  runMaxSpeedTest().catch(console.error);
}
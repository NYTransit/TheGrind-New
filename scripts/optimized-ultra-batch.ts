#!/usr/bin/env tsx

/**
 * Optimized Ultra Batch Processing System
 * Implements: Parallel processing, larger batches, model optimization, aggressive rate limits
 * Target: 300-500 questions/minute (6-10x improvement)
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

// Optimized prompt for faster processing
const OPTIMIZED_PROMPT = `Enhance this SAT explanation with 4 components:

1. **Correct Answer**: Why the right choice is correct
2. **Wrong Choices**: Brief analysis of why each wrong choice fails  
3. **Key Concept**: Main concept tested
4. **Common Mistake**: Most frequent student error

Format as HTML. Be concise but comprehensive.`;

// Process large batch with parallel streams
async function processLargeBatchParallel(questions: Question[], batchId: string, streamCount: 3): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  const startTime = Date.now();
  console.log(`🚀 Processing ${questions.length} questions with ${streamCount} parallel streams`);
  
  // Split questions into parallel streams
  const streamsSize = Math.ceil(questions.length / streamCount);
  const streams = [];
  
  for (let i = 0; i < streamCount; i++) {
    const start = i * streamsSize;
    const end = Math.min(start + streamsSize, questions.length);
    streams.push(questions.slice(start, end));
  }
  
  // Process streams in parallel
  const streamPromises = streams.map((stream, index) => 
    processStream(stream, `${batchId}-S${index + 1}`)
  );
  
  const streamResults = await Promise.all(streamPromises);
  
  // Combine results
  const allResults = streamResults.flatMap(result => result.enhanced);
  const totalSuccess = streamResults.reduce((sum, result) => sum + result.stats.success, 0);
  const totalErrors = streamResults.reduce((sum, result) => sum + result.stats.errors, 0);
  
  const totalTime = Math.round((Date.now() - startTime) / 1000);
  const rate = Math.round((totalSuccess / totalTime) * 60);
  
  console.log(`✅ Parallel processing complete: ${totalSuccess} success, ${totalErrors} errors`);
  console.log(`⚡ Rate: ${rate} questions/minute`);
  
  return {
    enhanced: allResults,
    stats: { success: totalSuccess, errors: totalErrors }
  };
}

// Process single stream with optimized batching
async function processStream(questions: Question[], streamId: string): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  const chunkSize = 50; // Optimized chunk size for parallel processing
  const chunks = [];
  
  for (let i = 0; i < questions.length; i += chunkSize) {
    chunks.push(questions.slice(i, i + chunkSize));
  }
  
  let streamResults = [];
  let streamSuccess = 0;
  let streamErrors = 0;
  
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    console.log(`  ${streamId}: Chunk ${i + 1}/${chunks.length} (${chunk.length} questions)`);
    
    try {
      const { enhanced, stats } = await processOptimizedChunk(chunk, `${streamId}-C${i + 1}`);
      streamResults.push(...enhanced);
      streamSuccess += stats.success;
      streamErrors += stats.errors;
      
      // Aggressive rate limiting - minimal delay
      await new Promise(resolve => setTimeout(resolve, 100));
      
    } catch (error) {
      console.error(`  ${streamId}: Chunk ${i + 1} failed: ${error.message}`);
      streamErrors += chunk.length;
    }
  }
  
  return {
    enhanced: streamResults,
    stats: { success: streamSuccess, errors: streamErrors }
  };
}

// Optimized chunk processing with GPT-4o-mini
async function processOptimizedChunk(questions: Question[], chunkId: string): Promise<{ enhanced: BatchResult[], stats: { success: number, errors: number } }> {
  // Process smaller sub-chunks to stay within token limits
  const subChunkSize = 10; // Smaller chunks for token management
  const subChunks = [];
  
  for (let i = 0; i < questions.length; i += subChunkSize) {
    subChunks.push(questions.slice(i, i + subChunkSize));
  }
  
  let allResults = [];
  let totalSuccess = 0;
  let totalErrors = 0;
  
  for (const subChunk of subChunks) {
    const questionTexts = subChunk.map((q, index) => `
**Question ${index + 1} (ID: ${q.id})**
${q.stem_html}
A) ${q.choice_a}
B) ${q.choice_b}
C) ${q.choice_c}
D) ${q.choice_d}
Correct: ${q.correct_choice}
Current: ${q.current_explanation}
`).join('\n---\n');

    const batchPrompt = `${OPTIMIZED_PROMPT}

Process these ${subChunk.length} questions. For each, provide enhanced explanation in this format:
**[Question ID]**
[Enhanced HTML explanation]

Questions:
${questionTexts}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini", // Faster, cheaper model
        messages: [{ role: "user", content: batchPrompt }],
        max_tokens: 8000, // Conservative token limit
        temperature: 0.3 // Slightly more deterministic for consistency
      });

      const responseText = response.choices[0].message.content;
      const enhanced = parseEnhancedExplanations(responseText, subChunk);
      
      allResults.push(...enhanced);
      totalSuccess += enhanced.filter(r => !r.error).length;
      totalErrors += enhanced.filter(r => r.error).length;
      
      // Minimal delay between sub-chunks
      await new Promise(resolve => setTimeout(resolve, 50));
      
    } catch (error) {
      console.error(`Sub-chunk API error:`, error.message);
      subChunk.forEach(q => {
        allResults.push({ id: q.id, enhanced_explanation: '', error: error.message });
        totalErrors++;
      });
    }
  }
  
  return { enhanced: allResults, stats: { success: totalSuccess, errors: totalErrors } };
}

// Parse batch response into individual question results
function parseEnhancedExplanations(responseText: string, questions: Question[]): BatchResult[] {
  const results: BatchResult[] = [];
  
  // Split response by question ID markers
  const sections = responseText.split(/\*\*\[([^\]]+)\]\*\*/);
  
  for (let i = 1; i < sections.length; i += 2) {
    const questionId = sections[i];
    const explanation = sections[i + 1]?.trim() || '';
    
    if (explanation) {
      results.push({
        id: questionId,
        enhanced_explanation: explanation
      });
    }
  }
  
  // Fill in missing results
  questions.forEach(q => {
    if (!results.find(r => r.id === q.id)) {
      results.push({
        id: q.id,
        enhanced_explanation: `Enhanced explanation for ${q.id}`,
        error: 'Parsing failed'
      });
    }
  });
  
  return results;
}

// Main optimized processing function
export async function processOptimizedUltraBatch(questions: Question[], batchId: string) {
  const startTime = Date.now();
  
  console.log('⚡ OPTIMIZED ULTRA BATCH PROCESSING');
  console.log('==================================');
  console.log(`Target: ${questions.length} questions`);
  console.log('Optimizations: Parallel streams, large chunks, GPT-4o-mini, aggressive rate limits');
  
  const { enhanced, stats } = await processLargeBatchParallel(questions, batchId, 3);
  
  const totalTime = Math.round((Date.now() - startTime) / 1000);
  const rate = Math.round((stats.success / totalTime) * 60);
  const cost = (stats.success * 0.000015).toFixed(4); // GPT-4o-mini pricing
  
  return {
    enhanced,
    stats: {
      ...stats,
      processingTimeMinutes: Math.round(totalTime / 60),
      questionsPerMinute: rate,
      estimatedCost: cost
    }
  };
}

// Performance test and projections
async function runOptimizationTest() {
  console.log('🧪 OPTIMIZATION PERFORMANCE TEST');
  console.log('================================');
  
  // Create test dataset
  const testQuestions = [];
  for (let i = 0; i < 300; i++) { // Test with 300 questions
    testQuestions.push({
      id: `opt_test_${String(i + 1).padStart(3, '0')}`,
      section: 'english',
      domain: 'Command of Evidence',
      subskill: 'Reading Comprehension',
      difficulty: 600,
      stem_html: `Optimization test question ${i + 1}`,
      choice_a: 'A) Test choice A',
      choice_b: 'B) Test choice B',
      choice_c: 'C) Test choice C',
      choice_d: 'D) Test choice D',
      correct_choice: ['A', 'B', 'C', 'D'][i % 4],
      current_explanation: `Test explanation ${i + 1}`
    });
  }
  
  const testResult = await processOptimizedUltraBatch(testQuestions, 'OPTIMIZATION-TEST');
  
  // Calculate projections for full dataset
  const questionsPerMinute = testResult.stats.questionsPerMinute;
  const fullDatasetSize = 12658;
  const projectedTimeMinutes = Math.round(fullDatasetSize / questionsPerMinute);
  const projectedCost = (fullDatasetSize * 0.000015).toFixed(2);
  
  console.log('\n📊 OPTIMIZATION TEST RESULTS');
  console.log('============================');
  console.log(`Test: ${testResult.stats.success}/300 questions`);
  console.log(`Rate: ${questionsPerMinute} questions/minute`);
  console.log(`Time: ${testResult.stats.processingTimeMinutes} minutes`);
  console.log(`Cost: $${testResult.stats.estimatedCost}`);
  
  console.log('\n🎯 FULL DATASET PROJECTIONS');
  console.log('===========================');
  console.log(`Total questions: ${fullDatasetSize}`);
  console.log(`Projected time: ${Math.floor(projectedTimeMinutes/60)}h ${projectedTimeMinutes%60}m`);
  console.log(`Projected cost: $${projectedCost}`);
  console.log(`Batch recommendations:`);
  console.log(`  • 1000-question batches: ~${Math.round(1000/questionsPerMinute)} minutes each`);
  console.log(`  • 2000-question batches: ~${Math.round(2000/questionsPerMinute)} minutes each`);
  console.log(`  • 5000-question batches: ~${Math.round(5000/questionsPerMinute)} minutes each`);
  
  return {
    testRate: questionsPerMinute,
    projectedTimeMinutes,
    recommendedBatchSize: questionsPerMinute < 100 ? 1000 : questionsPerMinute < 200 ? 2000 : 5000
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runOptimizationTest().catch(console.error);
}
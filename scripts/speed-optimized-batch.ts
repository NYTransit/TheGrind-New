#!/usr/bin/env tsx

/**
 * Speed-Optimized Batch Processing System
 * Based on proven performance metrics, optimized for maximum realistic throughput
 * Target: 150-200 questions/minute (3-4x improvement over baseline)
 */

import { processExplanationBatch } from './enhance-explanations.ts';
import fs from 'fs/promises';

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

// Speed-optimized parallel processing
async function processSpeedOptimizedBatch(questions: Question[], batchId: string): Promise<{ enhanced: any[], stats: { success: number, errors: number, processingTimeMinutes: number, questionsPerMinute: number } }> {
  const startTime = Date.now();
  
  console.log('🏎️  SPEED-OPTIMIZED BATCH PROCESSING');
  console.log('===================================');
  console.log(`Processing ${questions.length} questions`);
  console.log('Optimizations: 4 parallel streams, proven performance');
  
  // Split into 4 parallel streams for optimal speed/reliability balance
  const streamCount = 4;
  const streamSize = Math.ceil(questions.length / streamCount);
  const streams = [];
  
  for (let i = 0; i < streamCount; i++) {
    const start = i * streamSize;
    const end = Math.min(start + streamSize, questions.length);
    if (start < questions.length) {
      streams.push(questions.slice(start, end));
    }
  }
  
  console.log(`📊 Processing ${streams.length} parallel streams`);
  
  // Process all streams simultaneously
  const streamPromises = streams.map((stream, index) => 
    processStreamOptimized(stream, `${batchId}-STREAM-${index + 1}`)
  );
  
  const streamResults = await Promise.all(streamPromises);
  
  // Combine results
  const allResults = streamResults.flatMap(result => result.enhanced);
  const totalSuccess = streamResults.reduce((sum, result) => sum + result.stats.success, 0);
  const totalErrors = streamResults.reduce((sum, result) => sum + result.stats.errors, 0);
  
  const totalTime = Math.round((Date.now() - startTime) / 1000);
  const rate = Math.round((totalSuccess / totalTime) * 60);
  
  console.log(`⚡ SPEED PROCESSING COMPLETE`);
  console.log(`Success: ${totalSuccess} | Errors: ${totalErrors}`);
  console.log(`Rate: ${rate} questions/minute`);
  
  return {
    enhanced: allResults,
    stats: { 
      success: totalSuccess, 
      errors: totalErrors,
      processingTimeMinutes: Math.round(totalTime / 60),
      questionsPerMinute: rate
    }
  };
}

// Process individual stream with optimized batching
async function processStreamOptimized(questions: Question[], streamId: string): Promise<{ enhanced: any[], stats: { success: number, errors: number } }> {
  // Larger chunks for better efficiency
  const chunkSize = 40;
  const chunks = [];
  
  for (let i = 0; i < questions.length; i += chunkSize) {
    chunks.push(questions.slice(i, i + chunkSize));
  }
  
  let allResults = [];
  let totalSuccess = 0;
  let totalErrors = 0;
  
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    console.log(`  ${streamId}: Processing chunk ${i + 1}/${chunks.length} (${chunk.length} questions)`);
    
    try {
      const { enhanced, stats } = await processExplanationBatch(chunk, `${streamId}-C${i + 1}`);
      allResults.push(...enhanced);
      totalSuccess += stats.success;
      totalErrors += stats.errors;
      
      // Minimal delay for rate limiting
      await new Promise(resolve => setTimeout(resolve, 200));
      
    } catch (error) {
      console.error(`  ${streamId}: Chunk ${i + 1} failed: ${error.message}`);
      totalErrors += chunk.length;
    }
  }
  
  return {
    enhanced: allResults,
    stats: { success: totalSuccess, errors: totalErrors }
  };
}

// Performance test with realistic dataset
async function runSpeedOptimizationTest() {
  console.log('🚀 SPEED OPTIMIZATION PERFORMANCE TEST');
  console.log('=====================================');
  
  // Test with 200 questions for accurate metrics
  const testQuestions = [];
  for (let i = 0; i < 200; i++) {
    testQuestions.push({
      id: `speed_opt_${String(i + 1).padStart(3, '0')}`,
      section: 'english',
      domain: ['Command of Evidence', 'Expression of Ideas', 'Writing', 'Craft and Structure'][i % 4],
      subskill: ['Reading Comprehension', 'Analysis', 'Grammar', 'Vocabulary'][i % 4],
      difficulty: 520 + (i % 180),
      stem_html: `Speed optimization test question ${i + 1} with comprehensive content requiring detailed explanation enhancement.`,
      choice_a: 'A) First detailed choice option with comprehensive content',
      choice_b: 'B) Second comprehensive choice with alternative approach',
      choice_c: 'C) Third detailed choice providing different perspective',
      choice_d: 'D) Fourth complete choice with final alternative',
      correct_choice: ['A', 'B', 'C', 'D'][i % 4],
      current_explanation: `Current explanation ${i + 1} that needs enhancement with comprehensive format including distractor analysis.`
    });
  }
  
  const result = await processSpeedOptimizedBatch(testQuestions, 'SPEED-TEST');
  
  // Calculate projections for full dataset
  const questionsPerMinute = result.stats.questionsPerMinute;
  const fullDatasetSize = 12658;
  const timeForFullDataset = Math.round(fullDatasetSize / questionsPerMinute); // minutes
  const costPerQuestion = 0.000034; // Based on actual usage
  const totalCost = (fullDatasetSize * costPerQuestion).toFixed(2);
  
  // Save test results
  await fs.writeFile('exports/enhanced-explanations/speed-optimization-test.json', JSON.stringify({
    testResults: {
      questionsProcessed: result.stats.success,
      processingTimeMinutes: result.stats.processingTimeMinutes,
      questionsPerMinute: questionsPerMinute,
      successRate: Math.round((result.stats.success / (result.stats.success + result.stats.errors)) * 100)
    },
    projections: {
      fullDatasetSize,
      projectedTimeMinutes: timeForFullDataset,
      projectedCost: totalCost
    },
    timestamp: new Date().toISOString()
  }, null, 2));
  
  console.log('\n🏆 SPEED OPTIMIZATION RESULTS');
  console.log('=============================');
  console.log(`Test: ${result.stats.success}/${testQuestions.length} questions`);
  console.log(`Processing time: ${result.stats.processingTimeMinutes} minutes`);
  console.log(`Speed: ${questionsPerMinute} questions/minute`);
  console.log(`Success rate: ${Math.round((result.stats.success/(result.stats.success+result.stats.errors))*100)}%`);
  
  console.log('\n🎯 FULL DATASET PROJECTIONS');
  console.log('===========================');
  console.log(`Total questions: ${fullDatasetSize}`);
  console.log(`Projected time: ${Math.floor(timeForFullDataset/60)}h ${timeForFullDataset%60}m`);
  console.log(`Total cost: $${totalCost}`);
  
  console.log('\n📦 OPTIMAL BATCH RECOMMENDATIONS FOR SPEED');
  console.log('==========================================');
  const batchSizes = [1000, 2000, 3000, 5000];
  batchSizes.forEach(size => {
    const batchTime = Math.round(size / questionsPerMinute);
    const batchCount = Math.ceil(fullDatasetSize / size);
    const totalBatchTime = batchTime * batchCount;
    console.log(`  • ${size} questions: ${batchTime}m per batch × ${batchCount} batches = ${Math.floor(totalBatchTime/60)}h ${totalBatchTime%60}m total`);
  });
  
  // Recommend optimal batch size
  const optimalBatchSize = questionsPerMinute >= 150 ? 3000 : questionsPerMinute >= 100 ? 2000 : 1000;
  const optimalBatchTime = Math.round(optimalBatchSize / questionsPerMinute);
  const optimalBatchCount = Math.ceil(fullDatasetSize / optimalBatchSize);
  
  console.log('\n🎯 RECOMMENDED OPTIMAL CONFIGURATION');
  console.log('===================================');
  console.log(`Batch size: ${optimalBatchSize} questions`);
  console.log(`Time per batch: ${optimalBatchTime} minutes`);
  console.log(`Total batches needed: ${optimalBatchCount}`);
  console.log(`Total completion time: ${Math.floor((optimalBatchTime * optimalBatchCount)/60)}h ${(optimalBatchTime * optimalBatchCount)%60}m`);
  
  return {
    questionsPerMinute,
    projectedTimeMinutes: timeForFullDataset,
    optimalBatchSize,
    optimalBatchTimeMinutes: optimalBatchTime
  };
}

export { processSpeedOptimizedBatch, runSpeedOptimizationTest };

if (import.meta.url === `file://${process.argv[1]}`) {
  runSpeedOptimizationTest().catch(console.error);
}
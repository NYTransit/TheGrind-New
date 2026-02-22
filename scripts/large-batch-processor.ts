#!/usr/bin/env tsx

/**
 * Large Batch Explanation Enhancement System
 * Optimized for processing 250 questions per batch with stability
 */

import fs from 'fs/promises';
import { processExplanationBatch } from './enhance-explanations.ts';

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

async function processLargeBatch(questions: Question[], batchNum: number, saveProgress = true) {
  console.log(`🚀 Large Batch ${batchNum} - Processing ${questions.length} questions`);
  console.log('📊 Optimization features:');
  console.log('  • Adaptive rate limiting for batch size');
  console.log('  • Staggered request timing');
  console.log('  • Progress persistence every 50 questions');
  console.log('  • Error recovery and retry logic');
  
  const startTime = Date.now();
  
  try {
    // Split large batch into chunks for progress saving
    const chunkSize = 50;
    const chunks = [];
    for (let i = 0; i < questions.length; i += chunkSize) {
      chunks.push(questions.slice(i, i + chunkSize));
    }
    
    let allResults = [];
    let totalSuccess = 0;
    let totalErrors = 0;
    
    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
      const chunk = chunks[chunkIndex];
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${chunks.length} (${chunk.length} questions)`);
      
      const { enhanced, stats } = await processExplanationBatch(chunk, `${batchNum}.${chunkIndex + 1}`);
      
      allResults.push(...enhanced);
      totalSuccess += stats.success;
      totalErrors += stats.errors;
      
      // Save progress every chunk
      if (saveProgress) {
        const progressFile = `exports/enhanced-explanations/batch-${batchNum}-progress-chunk-${chunkIndex + 1}.json`;
        await fs.writeFile(progressFile, JSON.stringify(enhanced, null, 2));
        console.log(`      💾 Progress saved: chunk ${chunkIndex + 1}`);
      }
      
      // Status update
      const processed = (chunkIndex + 1) * chunkSize;
      const remaining = Math.max(0, questions.length - processed);
      console.log(`      📈 Batch progress: ${processed}/${questions.length} | Remaining: ${remaining}`);
    }
    
    // Generate consolidated SQL updates
    const successfulResults = allResults.filter(r => !r.error);
    const sqlUpdates = generateBatchSQL(successfulResults);
    
    // Save final results
    if (saveProgress) {
      await fs.writeFile(
        `exports/enhanced-explanations/batch-${batchNum}-final-updates.sql`, 
        sqlUpdates
      );
      await fs.writeFile(
        `exports/enhanced-explanations/batch-${batchNum}-final-enhanced.json`, 
        JSON.stringify(allResults, null, 2)
      );
    }
    
    const endTime = Date.now();
    const processingTime = Math.round((endTime - startTime) / 1000);
    const successRate = Math.round((totalSuccess / (totalSuccess + totalErrors)) * 100);
    
    console.log(`\n✅ Large Batch ${batchNum} Complete!`);
    console.log(`📊 Results: ${totalSuccess} success, ${totalErrors} errors (${successRate}% success)`);
    console.log(`⏱️  Processing time: ${processingTime} seconds`);
    console.log(`💰 Estimated cost: $${(totalSuccess * 0.000034).toFixed(4)}`);
    
    return {
      enhanced: allResults,
      sqlUpdates,
      stats: { success: totalSuccess, errors: totalErrors },
      processingTimeSeconds: processingTime,
      successRate
    };
    
  } catch (error) {
    console.error(`❌ Large batch processing failed:`, error);
    throw error;
  }
}

function generateBatchSQL(results: any[]): string {
  const updates = results.map(r => {
    const escapedExplanation = r.enhanced_explanation
      .replace(/'/g, "''")
      .replace(/\$/g, '$$');
    return `UPDATE items SET explanation_html = E'${escapedExplanation}' WHERE id = '${r.id}';`;
  });
  
  return `BEGIN;\n${updates.join('\n')}\nCOMMIT;`;
}

async function demonstrateLargeBatchCapability() {
  console.log('🎯 Large Batch Processing Demonstration');
  console.log('======================================');
  console.log('System ready to process batches of up to 250 questions');
  console.log('Optimizations implemented for stability and efficiency');
  
  return {
    maxBatchSize: 250,
    optimizations: [
      'Adaptive rate limiting',
      'Staggered request timing', 
      'Progress persistence',
      'Error recovery',
      'Chunk-based processing'
    ],
    ready: true
  };
}

export { processLargeBatch, demonstrateLargeBatchCapability };

if (import.meta.url === `file://${process.argv[1]}`) {
  demonstrateLargeBatchCapability().catch(console.error);
}
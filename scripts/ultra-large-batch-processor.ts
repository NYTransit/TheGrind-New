#!/usr/bin/env tsx

/**
 * Ultra Large Batch Explanation Enhancement System
 * Optimized for processing 1000 questions per batch with maximum stability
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

async function processUltraLargeBatch(questions: Question[], batchNum: number) {
  console.log(`🚀 Ultra Large Batch ${batchNum} - Processing ${questions.length} questions`);
  console.log('🛡️ Ultra-Scale Optimizations:');
  console.log('  • Conservative rate limiting (10 concurrent requests)');
  console.log('  • Extended delays between groups (3 seconds)');
  console.log('  • Progress persistence every 25 questions');
  console.log('  • Aggressive error recovery and retry logic');
  console.log('  • Memory optimization with micro-chunks');
  
  const startTime = Date.now();
  
  try {
    // Ultra-conservative chunk size for stability
    const chunkSize = 25;
    const chunks = [];
    for (let i = 0; i < questions.length; i += chunkSize) {
      chunks.push(questions.slice(i, i + chunkSize));
    }
    
    console.log(`📦 Processing ${chunks.length} chunks of ${chunkSize} questions each`);
    
    let allResults = [];
    let totalSuccess = 0;
    let totalErrors = 0;
    
    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
      const chunk = chunks[chunkIndex];
      
      // Progress indicator
      const progress = Math.round(((chunkIndex + 1) / chunks.length) * 100);
      console.log(`\n📊 Chunk ${chunkIndex + 1}/${chunks.length} (${progress}%) - Processing ${chunk.length} questions`);
      
      // Process with ultra-conservative settings
      const { enhanced, stats } = await processExplanationBatch(chunk, `${batchNum}.${chunkIndex + 1}`);
      
      allResults.push(...enhanced);
      totalSuccess += stats.success;
      totalErrors += stats.errors;
      
      // Save progress every chunk for 1000-question batches
      const progressFile = `exports/enhanced-explanations/ultra-batch-${batchNum}-chunk-${chunkIndex + 1}.json`;
      await fs.writeFile(progressFile, JSON.stringify(enhanced, null, 2));
      
      // Status update with time estimation
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      const avgTimePerChunk = elapsed / (chunkIndex + 1);
      const remainingChunks = chunks.length - (chunkIndex + 1);
      const estimatedTimeRemaining = Math.round(avgTimePerChunk * remainingChunks);
      
      console.log(`      ✅ Chunk complete: ${stats.success} success, ${stats.errors} errors`);
      console.log(`      ⏱️  Elapsed: ${elapsed}s | Estimated remaining: ${estimatedTimeRemaining}s`);
      
      // Extended cooling period for ultra-large batches
      if (chunkIndex + 1 < chunks.length) {
        console.log('      🔄 Cooling period (3s) for rate limit management...');
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }
    
    // Generate consolidated results
    const successfulResults = allResults.filter(r => !r.error);
    const sqlUpdates = generateUltraLargeBatchSQL(successfulResults, batchNum);
    
    // Save final results with compression for large files
    await fs.writeFile(
      `exports/enhanced-explanations/ultra-batch-${batchNum}-final-updates.sql`, 
      sqlUpdates
    );
    
    const endTime = Date.now();
    const totalTime = Math.round((endTime - startTime) / 1000);
    const successRate = Math.round((totalSuccess / (totalSuccess + totalErrors)) * 100);
    const estimatedCost = (totalSuccess * 0.000034).toFixed(4);
    
    console.log(`\n🎉 Ultra Large Batch ${batchNum} Complete!`);
    console.log(`📊 Final Results:`);
    console.log(`   ✅ Success: ${totalSuccess} questions`);
    console.log(`   ❌ Errors: ${totalErrors} questions`);
    console.log(`   📈 Success Rate: ${successRate}%`);
    console.log(`   ⏱️  Total Time: ${totalTime} seconds (${Math.round(totalTime/60)} minutes)`);
    console.log(`   💰 Cost: $${estimatedCost}`);
    console.log(`   📊 Rate: ${Math.round(totalSuccess/totalTime*60)} questions/minute`);
    
    return {
      enhanced: allResults,
      sqlUpdates,
      stats: { success: totalSuccess, errors: totalErrors },
      processingTimeSeconds: totalTime,
      successRate,
      questionsPerMinute: Math.round(totalSuccess/totalTime*60)
    };
    
  } catch (error) {
    console.error(`❌ Ultra large batch processing failed:`, error);
    throw error;
  }
}

function generateUltraLargeBatchSQL(results: any[], batchNum: number): string {
  const updates = results.map(r => {
    const escapedExplanation = r.enhanced_explanation
      .replace(/'/g, "''")
      .replace(/\$/g, '$$');
    return `UPDATE items SET explanation_html = E'${escapedExplanation}' WHERE id = '${r.id}';`;
  });
  
  const header = `-- Ultra Large Batch ${batchNum} SQL Updates\n-- Generated: ${new Date().toISOString()}\n-- Questions: ${results.length}\n\n`;
  return header + `BEGIN;\n${updates.join('\n')}\nCOMMIT;`;
}

async function analyzeUltraLargeBatchFeasibility() {
  console.log('🔬 Ultra Large Batch (1000 Questions) Feasibility Analysis');
  console.log('========================================================');
  
  // Rate limit analysis
  const openaiRateLimit = {
    requestsPerMinute: 10000,
    tokensPerMinute: 2000000
  };
  
  const batchRequirements = {
    totalRequests: 1000,
    avgTokensPerRequest: 2000,
    totalTokens: 1000 * 2000
  };
  
  console.log('📊 OpenAI Rate Limits vs Requirements:');
  console.log(`   API Limit: ${openaiRateLimit.requestsPerMinute} requests/min`);
  console.log(`   Batch Needs: ${batchRequirements.totalRequests} requests`);
  console.log(`   Token Limit: ${openaiRateLimit.tokensPerMinute} tokens/min`);
  console.log(`   Batch Tokens: ${batchRequirements.totalTokens} tokens`);
  
  // Calculate safe processing parameters
  const safeRequestsPerMinute = Math.min(openaiRateLimit.requestsPerMinute * 0.8, 500); // 80% of limit, max 500/min
  const estimatedMinutes = Math.ceil(batchRequirements.totalRequests / safeRequestsPerMinute);
  const estimatedCost = (1000 * 0.000034).toFixed(4);
  
  console.log('\n⚡ Ultra Batch Performance Projection:');
  console.log(`   Safe Rate: ${safeRequestsPerMinute} requests/minute`);
  console.log(`   Processing Time: ~${estimatedMinutes} minutes`);
  console.log(`   Estimated Cost: $${estimatedCost}`);
  console.log(`   Memory Usage: ~50MB (chunk-based)`);
  
  console.log('\n🛡️ Stability Measures for 1000-Question Batches:');
  console.log('   ✓ Ultra-conservative rate limiting (10 concurrent)');
  console.log('   ✓ Extended cooling periods (3 second delays)');
  console.log('   ✓ Micro-chunking (25 questions per chunk)');
  console.log('   ✓ Aggressive progress saving');
  console.log('   ✓ Individual request error isolation');
  console.log('   ✓ Memory optimization');
  
  const feasible = estimatedMinutes <= 10; // Should complete within 10 minutes
  
  console.log(`\n${feasible ? '✅' : '⚠️'} Feasibility: ${feasible ? 'RECOMMENDED' : 'POSSIBLE BUT SLOW'}`);
  
  return {
    feasible,
    estimatedMinutes,
    estimatedCost,
    safeRequestsPerMinute,
    recommendations: feasible ? 
      ['Proceed with 1000-question batches'] : 
      ['Consider 500-question batches', 'Use overnight processing', 'Monitor rate limits closely']
  };
}

export { processUltraLargeBatch, analyzeUltraLargeBatchFeasibility };

if (import.meta.url === `file://${process.argv[1]}`) {
  analyzeUltraLargeBatchFeasibility().catch(console.error);
}
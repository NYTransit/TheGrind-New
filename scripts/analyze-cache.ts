#!/usr/bin/env tsx

// Quick analysis of cached validation results
import fs from 'fs';
import path from 'path';

async function analyzeCacheResults() {
  try {
    const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
    const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
    
    const results = Object.values(cacheData) as any[];
    
    const stats = {
      total: results.length,
      kept: results.filter(r => r.action === 'keep').length,
      excluded: results.filter(r => r.action === 'exclude').length,
      agreementRate: 0,
      avgConfidence: 0,
      avgTokensUsed: 0,
      exclusionReasons: {} as Record<string, number>
    };
    
    stats.agreementRate = stats.kept / stats.total;
    stats.avgConfidence = results.reduce((sum, r) => sum + r.model_confidence, 0) / stats.total;
    stats.avgTokensUsed = results.reduce((sum, r) => sum + r.tokens_in + r.tokens_out, 0) / stats.total;
    
    // Count exclusion reasons
    results.filter(r => r.action === 'exclude').forEach(r => {
      stats.exclusionReasons[r.reason] = (stats.exclusionReasons[r.reason] || 0) + 1;
    });
    
    console.log('=== Interim Validation Results ===');
    console.log(`Questions processed: ${stats.total}`);
    console.log(`Agreement rate: ${(stats.agreementRate * 100).toFixed(2)}%`);
    console.log(`Average confidence: ${stats.avgConfidence.toFixed(3)}`);
    console.log(`Average tokens per question: ${stats.avgTokensUsed.toFixed(0)}`);
    console.log(`Estimated cost so far: $${(stats.total * 0.000034).toFixed(4)}`);
    
    console.log('\nExclusion Reasons:');
    Object.entries(stats.exclusionReasons)
      .sort((a, b) => b[1] - a[1])
      .forEach(([reason, count]) => {
        console.log(`- ${reason}: ${count} (${((count/stats.excluded)*100).toFixed(1)}%)`);
      });
    
    // Show some examples of disagreements
    console.log('\nExample Disagreements:');
    const disagreements = results.filter(r => r.reason === 'model disagrees').slice(0, 3);
    disagreements.forEach(r => {
      console.log(`- Question ${r.id.substring(0, 8)}...: Model says ${r.model_answer} (confidence: ${r.model_confidence})`);
    });
    
    console.log(`\nValidation is ongoing... Check back for complete results.`);
    
  } catch (error) {
    console.error('Error analyzing cache:', error);
  }
}

analyzeCacheResults();
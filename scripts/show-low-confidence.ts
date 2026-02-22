#!/usr/bin/env tsx

// Show low confidence validation results
import fs from 'fs';
import path from 'path';

async function showLowConfidence() {
  try {
    const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
    const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
    
    const results = Object.values(cacheData) as any[];
    
    // Find disagreements with low confidence (might indicate ambiguous questions)
    const lowConfidence = results.filter(r => 
      r.reason === 'model disagrees' && 
      r.model_confidence < 0.8
    ).sort((a, b) => a.model_confidence - b.model_confidence);
    
    console.log(`=== LOW CONFIDENCE DISAGREEMENTS ===`);
    console.log(`Found ${lowConfidence.length} cases where AI had <80% confidence`);
    console.log(`(These might indicate ambiguous or poorly written questions)\n`);
    
    // Show the lowest confidence cases
    for (let i = 0; i < Math.min(3, lowConfidence.length); i++) {
      const case_ = lowConfidence[i];
      
      // Get question details
      const { db } = await import('../server/db.js');
      const { items } = await import('../shared/schema.js');
      const { eq } = await import('drizzle-orm');
      
      const questionData = await db.select().from(items).where(eq(items.id, case_.id));
      
      if (questionData.length === 0) continue;
      
      const question = questionData[0];
      
      console.log(`=== LOW CONFIDENCE EXAMPLE ${i + 1} ===`);
      console.log(`Question ID: ${case_.id}`);
      console.log(`Subject: ${question.section}`);
      console.log(`Confidence: ${Math.round(case_.model_confidence * 100)}%\n`);
      
      console.log('QUESTION:');
      const questionText = question.stemHtml || question.stemTex || 'No question text';
      console.log(questionText.substring(0, 200) + (questionText.length > 200 ? '...' : ''));
      console.log();
      
      console.log('ANSWER CHOICES:');
      console.log(`A) ${question.choiceA?.substring(0, 50) || ''}${question.choiceA?.length > 50 ? '...' : ''}`);
      console.log(`B) ${question.choiceB?.substring(0, 50) || ''}${question.choiceB?.length > 50 ? '...' : ''}`);
      console.log(`C) ${question.choiceC?.substring(0, 50) || ''}${question.choiceC?.length > 50 ? '...' : ''}`);
      console.log(`D) ${question.choiceD?.substring(0, 50) || ''}${question.choiceD?.length > 50 ? '...' : ''}`);
      console.log();
      
      console.log('ANSWER DISAGREEMENT:');
      console.log(`❌ Database: ${question.correctChoice}`);
      console.log(`🤔 AI: ${case_.model_answer} (${Math.round(case_.model_confidence * 100)}% confidence)`);
      console.log(`Note: Low confidence might indicate question ambiguity\n`);
      console.log('---\n');
    }
    
    // Also show statistics
    const confidenceRanges = {
      'Very Low (< 50%)': results.filter(r => r.model_confidence < 0.5).length,
      'Low (50-70%)': results.filter(r => r.model_confidence >= 0.5 && r.model_confidence < 0.7).length,
      'Medium (70-90%)': results.filter(r => r.model_confidence >= 0.7 && r.model_confidence < 0.9).length,
      'High (90-95%)': results.filter(r => r.model_confidence >= 0.9 && r.model_confidence < 0.95).length,
      'Very High (95%+)': results.filter(r => r.model_confidence >= 0.95).length,
    };
    
    console.log('=== CONFIDENCE DISTRIBUTION ===');
    Object.entries(confidenceRanges).forEach(([range, count]) => {
      const percentage = Math.round((count / results.length) * 100);
      console.log(`${range}: ${count} questions (${percentage}%)`);
    });
    
  } catch (error) {
    console.error('Error:', error);
  }
}

showLowConfidence();
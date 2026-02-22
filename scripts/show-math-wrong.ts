#!/usr/bin/env tsx

// Show details of a math question with wrong answer
import fs from 'fs';
import path from 'path';

async function showMathWrongAnswer() {
  try {
    // Load cache data
    const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
    const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
    
    // Find a math question where model disagrees with high confidence
    const results = Object.values(cacheData) as any[];
    const mathDisagreement = results.find(r => 
      r.reason === 'model disagrees' && 
      r.model_confidence >= 0.9 &&
      r.id !== 'dd_math_Math_Linear Equations_700-739_1754792996_38' // Skip the one we just showed
    );
    
    if (!mathDisagreement) {
      // If no math pattern in ID, just get any high-confidence disagreement
      const anyDisagreement = results.find(r => r.reason === 'model disagrees' && r.model_confidence >= 0.9);
      if (!anyDisagreement) {
        console.log('No high-confidence disagreements found yet.');
        return;
      }
      console.log('Found high-confidence disagreement (checking if math)...');
    }
    
    const targetQuestion = mathDisagreement || results.find(r => r.reason === 'model disagrees' && r.model_confidence >= 0.9);
    
    // Get the actual question from database
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq } = await import('drizzle-orm');
    
    const questionData = await db.select().from(items).where(eq(items.id, targetQuestion.id));
    
    if (questionData.length === 0) {
      console.log('Question not found in database.');
      return;
    }
    
    const question = questionData[0];
    
    console.log('=== MATH WRONG ANSWER EXAMPLE ===\n');
    console.log(`Question ID: ${question.id}`);
    console.log(`Subject: ${question.section}`);
    console.log(`Subskill: ${question.subskill}`);
    console.log(`Level: ${question.levelTag}\n`);
    
    console.log('QUESTION:');
    console.log(question.stemHtml || question.stemTex || 'No question text');
    console.log();
    
    console.log('ANSWER CHOICES:');
    console.log(`A) ${question.choiceA}`);
    console.log(`B) ${question.choiceB}`);
    console.log(`C) ${question.choiceC}`);
    console.log(`D) ${question.choiceD}`);
    console.log();
    
    console.log('ANSWER ANALYSIS:');
    console.log(`❌ Stored Answer: ${question.correctChoice}`);
    console.log(`✅ AI Answer: ${targetQuestion.model_answer} (confidence: ${targetQuestion.model_confidence})`);
    console.log();
    
    if (question.explanation) {
      console.log('STORED EXPLANATION:');
      console.log(question.explanation.substring(0, 500) + (question.explanation.length > 500 ? '...' : ''));
      console.log();
    }
    
    console.log('VALIDATION DETAILS:');
    console.log(`- Subject confirmed: ${question.section}`);
    console.log(`- Tokens used: ${targetQuestion.tokens_in + targetQuestion.tokens_out}`);
    console.log(`- Response time: ${targetQuestion.latency_ms}ms`);
    console.log(`- Action: ${targetQuestion.action}`);
    
  } catch (error) {
    console.error('Error showing math wrong answer example:', error);
  }
}

showMathWrongAnswer();
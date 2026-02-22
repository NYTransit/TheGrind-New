#!/usr/bin/env tsx

// Show details of a question with wrong answer
import fs from 'fs';
import path from 'path';

async function showWrongAnswerExample() {
  try {
    // Load cache data
    const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
    const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
    
    // Find a question where model disagrees
    const results = Object.values(cacheData) as any[];
    const disagreement = results.find(r => r.reason === 'model disagrees' && r.model_confidence >= 0.9);
    
    if (!disagreement) {
      console.log('No high-confidence disagreements found yet.');
      return;
    }
    
    // Get the actual question from database
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq } = await import('drizzle-orm');
    
    const questionData = await db.select().from(items).where(eq(items.id, disagreement.id));
    
    if (questionData.length === 0) {
      console.log('Question not found in database.');
      return;
    }
    
    const question = questionData[0];
    
    console.log('=== WRONG ANSWER EXAMPLE ===\n');
    console.log(`Question ID: ${question.id}`);
    console.log(`Subject: ${question.section}`);
    console.log(`Subskill: ${question.subskill}`);
    console.log(`Level: ${question.levelTag}\n`);
    
    console.log('QUESTION:');
    console.log(question.stemHtml || question.stemTex || 'No question text');
    console.log();
    
    if (question.passageHtml) {
      console.log('PASSAGE:');
      console.log(question.passageHtml);
      console.log();
    } else {
      console.log('PASSAGE: None found in passageHtml field');
      console.log();
    }
    
    console.log('ANSWER CHOICES:');
    console.log(`A) ${question.choiceA}`);
    console.log(`B) ${question.choiceB}`);
    console.log(`C) ${question.choiceC}`);
    console.log(`D) ${question.choiceD}`);
    console.log();
    
    console.log('ANSWER ANALYSIS:');
    console.log(`❌ Stored Answer: ${question.correctChoice}`);
    console.log(`✅ AI Answer: ${disagreement.model_answer} (confidence: ${disagreement.model_confidence})`);
    console.log();
    
    if (question.explanation) {
      console.log('STORED EXPLANATION:');
      console.log(question.explanation.substring(0, 300) + (question.explanation.length > 300 ? '...' : ''));
      console.log();
    }
    
    console.log('VALIDATION DETAILS:');
    console.log(`- Tokens used: ${disagreement.tokens_in + disagreement.tokens_out}`);
    console.log(`- Response time: ${disagreement.latency_ms}ms`);
    console.log(`- Action: ${disagreement.action}`);
    
  } catch (error) {
    console.error('Error showing wrong answer example:', error);
  }
}

showWrongAnswerExample();
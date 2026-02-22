#!/usr/bin/env tsx

// Find questions where AI couldn't identify a correct answer
import fs from 'fs';
import path from 'path';

async function findNoCorrectAnswer() {
  try {
    // Load cache data
    const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
    const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
    
    // Find questions where AI couldn't identify a correct answer
    const results = Object.values(cacheData) as any[];
    
    // Look for different patterns that might indicate no correct answer
    const noCorrectAnswerCases = results.filter(r => 
      r.reason === 'validation error' ||
      (r.reason === 'model disagrees' && r.model_confidence < 0.5) ||
      (r.model_answer === null || r.model_answer === undefined)
    );
    
    console.log(`Found ${noCorrectAnswerCases.length} potential "no correct answer" cases out of ${results.length} total\n`);
    
    if (noCorrectAnswerCases.length === 0) {
      console.log('No cases found where AI couldn\'t identify a correct answer.');
      console.log('This suggests that for every question checked, the AI found a reasonable answer choice.\n');
      
      // Show low confidence cases instead
      const lowConfidence = results.filter(r => 
        r.reason === 'model disagrees' && r.model_confidence < 0.7
      ).slice(0, 5);
      
      if (lowConfidence.length > 0) {
        console.log('=== LOW CONFIDENCE DISAGREEMENTS ===');
        console.log('(These might indicate ambiguous or poorly written questions)\n');
        
        for (const case_ of lowConfidence) {
          console.log(`Question ID: ${case_.id}`);
          console.log(`Database Answer: ${case_.stored_answer}`);
          console.log(`AI Answer: ${case_.model_answer} (confidence: ${case_.model_confidence})`);
          console.log(`Reason: ${case_.reason}`);
          console.log('---');
        }
      }
      return;
    }
    
    // Show examples of no correct answer cases
    for (let i = 0; i < Math.min(3, noCorrectAnswerCases.length); i++) {
      const case_ = noCorrectAnswerCases[i];
      
      // Get the actual question from database
      const { db } = await import('../server/db.js');
      const { items } = await import('../shared/schema.js');
      const { eq } = await import('drizzle-orm');
      
      const questionData = await db.select().from(items).where(eq(items.id, case_.id));
      
      if (questionData.length === 0) {
        console.log(`Question ${case_.id} not found in database.\n`);
        continue;
      }
      
      const question = questionData[0];
      
      console.log(`=== NO CORRECT ANSWER EXAMPLE ${i + 1} ===\n`);
      console.log(`Question ID: ${question.id}`);
      console.log(`Subject: ${question.section}`);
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
      
      console.log('VALIDATION ISSUE:');
      console.log(`Database Answer: ${question.correctChoice}`);
      console.log(`AI Analysis: ${case_.reason}`);
      if (case_.model_answer) {
        console.log(`AI Answer: ${case_.model_answer} (confidence: ${case_.model_confidence || 'N/A'})`);
      } else {
        console.log('AI Answer: Could not determine');
      }
      console.log(`Action: ${case_.action}`);
      console.log('\n---\n');
    }
    
  } catch (error) {
    console.error('Error finding no correct answer examples:', error);
  }
}

findNoCorrectAnswer();
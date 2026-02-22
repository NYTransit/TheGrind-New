#!/usr/bin/env tsx

/**
 * Optimized Math Validator - GPT-4o for complex calculations
 * Higher accuracy for mathematical reasoning
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function optimizedMathValidator() {
  console.log('=== OPTIMIZED MATH VALIDATOR - GPT-4o ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql } = await import('drizzle-orm');

  let processed = 0;
  let corrected = 0;
  let confirmed = 0;
  let errors = 0;
  
  try {
    console.log('Loading math questions for validation...');
    
    const mathQuestions = await db.select().from(items)
      .where(eq(items.section, 'math'))
      .limit(3000); // Large batch
    
    console.log(`Found ${mathQuestions.length} math questions to validate`);
    console.log('Using GPT-4o for superior mathematical reasoning\n');
    
    const startTime = Date.now();
    const BATCH_SIZE = 8; // Larger batch for speed
    
    for (let i = 0; i < mathQuestions.length; i += BATCH_SIZE) {
      const batch = mathQuestions.slice(i, i + BATCH_SIZE);
      
      const promises = batch.map(async (question) => {
        try {
          const prompt = `Solve this SAT math problem step-by-step:

${question.stemHtml}

A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current answer: ${question.correctChoice}

Solve mathematically and verify the answer. Show your work briefly.

Respond in JSON: {"correct_answer": "A|B|C|D", "confidence": 0.98, "solution": "Brief mathematical steps"}`;

          const response = await openai.chat.completions.create({
            model: "gpt-4o", // Best math reasoning model
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0,
            max_tokens: 400
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (result.correct_answer !== question.correctChoice && result.confidence >= 0.90) {
            await db.update(items)
              .set({ correctChoice: result.correct_answer })
              .where(eq(items.id, question.id));
            
            return { 
              type: 'corrected', 
              question: question.id, 
              from: question.correctChoice, 
              to: result.correct_answer, 
              confidence: result.confidence,
              solution: result.solution?.substring(0, 60) + '...'
            };
            
          } else if (result.correct_answer === question.correctChoice) {
            return { 
              type: 'confirmed', 
              question: question.id, 
              answer: result.correct_answer, 
              confidence: result.confidence 
            };
            
          } else {
            return { 
              type: 'low_confidence', 
              question: question.id, 
              confidence: result.confidence
            };
          }
          
        } catch (error) {
          return { type: 'error', question: question.id, error: error.message };
        }
      });
      
      const results = await Promise.all(promises);
      
      results.forEach(result => {
        processed++;
        
        if (result.type === 'corrected') {
          corrected++;
          console.log(`✅ [${processed}] ${result.question}: ${result.from} → ${result.to} (${Math.round(result.confidence * 100)}%) - ${result.solution}`);
        } else if (result.type === 'confirmed') {
          confirmed++;
          if (processed % 20 === 0) {
            console.log(`✓ [${processed}] ${result.question}: ${result.answer} confirmed (${Math.round(result.confidence * 100)}%)`);
          }
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.question}: ${result.error}`);
        }
      });
      
      if (processed % 80 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = mathQuestions.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- MATH Progress [${processed}/${mathQuestions.length}] ---`);
        console.log(`Corrected: ${corrected} | Confirmed: ${confirmed} | Rate: ${rate.toFixed(1)}/sec | ETA: ${eta}min\n`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 50)); // Minimal delay
    }
    
    const totalTime = (Date.now() - startTime) / 1000;
    
    console.log('\n=== MATH VALIDATION COMPLETE ===');
    console.log(`Processed: ${processed} | Corrected: ${corrected} | Confirmed: ${confirmed}`);
    console.log(`Time: ${Math.round(totalTime)}s | Rate: ${(processed / totalTime).toFixed(1)}/sec`);
    console.log(`Correction rate: ${Math.round((corrected / processed) * 100)}%`);
    
  } catch (error) {
    console.error('Error in math validation:', error);
  }
}

optimizedMathValidator().catch(console.error);
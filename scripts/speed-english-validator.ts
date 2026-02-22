#!/usr/bin/env tsx

/**
 * Speed English Validator - GPT-3.5-turbo for fast text processing
 * Optimized for reading comprehension and grammar
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function speedEnglishValidator() {
  console.log('=== SPEED ENGLISH VALIDATOR - GPT-3.5-turbo ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql } = await import('drizzle-orm');

  let processed = 0;
  let corrected = 0;
  let confirmed = 0;
  let errors = 0;
  
  try {
    console.log('Loading English questions for fast validation...');
    
    const englishQuestions = await db.select().from(items)
      .where(eq(items.section, 'english'))
      .limit(4000); // Full dataset
    
    console.log(`Found ${englishQuestions.length} English questions to validate`);
    console.log('Using GPT-3.5-turbo for speed optimization\n');
    
    const startTime = Date.now();
    const BATCH_SIZE = 12; // Large batch for maximum speed
    
    for (let i = 0; i < englishQuestions.length; i += BATCH_SIZE) {
      const batch = englishQuestions.slice(i, i + BATCH_SIZE);
      
      const promises = batch.map(async (question) => {
        try {
          const questionText = question.passageHtml 
            ? `Passage: ${question.passageHtml}\n\nQuestion: ${question.stemHtml}`
            : question.stemHtml;
          
          const prompt = `SAT English question - validate quickly:

${questionText}

A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current answer: ${question.correctChoice}

Focus on: grammar rules, reading comprehension, evidence from text.

JSON: {"correct_answer": "A|B|C|D", "confidence": 0.95}`;

          const response = await openai.chat.completions.create({
            model: "gpt-3.5-turbo", // Fast and efficient
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0,
            max_tokens: 100 // Minimal tokens for speed
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (result.correct_answer !== question.correctChoice && result.confidence >= 0.88) {
            await db.update(items)
              .set({ correctChoice: result.correct_answer })
              .where(eq(items.id, question.id));
            
            return { 
              type: 'corrected', 
              question: question.id, 
              from: question.correctChoice, 
              to: result.correct_answer, 
              confidence: result.confidence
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
          console.log(`✅ [${processed}] ${result.question}: ${result.from} → ${result.to} (${Math.round(result.confidence * 100)}%)`);
        } else if (result.type === 'confirmed') {
          confirmed++;
          if (processed % 50 === 0) {
            console.log(`✓ [${processed}] Batch confirmed...`);
          }
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.question}: ${result.error}`);
        }
      });
      
      if (processed % 120 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = englishQuestions.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- ENGLISH Progress [${processed}/${englishQuestions.length}] ---`);
        console.log(`Corrected: ${corrected} | Confirmed: ${confirmed} | Rate: ${rate.toFixed(1)}/sec | ETA: ${eta}min\n`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 25)); // Very minimal delay
    }
    
    const totalTime = (Date.now() - startTime) / 1000;
    
    console.log('\n=== ENGLISH VALIDATION COMPLETE ===');
    console.log(`Processed: ${processed} | Corrected: ${corrected} | Confirmed: ${confirmed}`);
    console.log(`Time: ${Math.round(totalTime)}s | Rate: ${(processed / totalTime).toFixed(1)}/sec`);
    console.log(`Correction rate: ${Math.round((corrected / processed) * 100)}%`);
    
  } catch (error) {
    console.error('Error in English validation:', error);
  }
}

speedEnglishValidator().catch(console.error);
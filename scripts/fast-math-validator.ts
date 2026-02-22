#!/usr/bin/env tsx

/**
 * Fast Math Answer Validator - Optimized for Speed
 * Uses GPT-4o-mini for remaining 9,296 math questions
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function fastMathValidator() {
  console.log('=== FAST MATH VALIDATOR - GPT-4o-mini ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql } = await import('drizzle-orm');

  let processed = 0;
  let corrected = 0;
  let confirmed = 0;
  let errors = 0;
  
  try {
    // Get remaining math questions that need validation
    console.log('Loading remaining math questions...');
    
    const remainingMath = await db.select().from(items)
      .where(and(
        eq(items.section, 'math'),
        sql`id NOT LIKE 'math_000%' OR id NOT IN (
          SELECT id FROM items 
          WHERE section = 'math' 
          AND id LIKE ANY(ARRAY['dd_math_%', 'q_%'])
        )`
      ))
      .limit(2000); // Process in manageable batches
    
    console.log(`Found ${remainingMath.length} math questions to validate`);
    console.log('Sample IDs:', remainingMath.slice(0, 3).map(q => q.id));
    
    if (remainingMath.length === 0) {
      console.log('No remaining math questions found. Validation may be complete.');
      return;
    }
    
    console.log('\nStarting fast validation process...\n');
    const startTime = Date.now();
    
    // Process in parallel batches for speed
    const BATCH_SIZE = 5; // Process 5 questions simultaneously
    
    for (let i = 0; i < remainingMath.length; i += BATCH_SIZE) {
      const batch = remainingMath.slice(i, i + BATCH_SIZE);
      
      // Process batch in parallel
      const promises = batch.map(async (question) => {
        try {
          const prompt = `Validate this SAT math question quickly:

Question: ${question.stemHtml}

A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current answer: ${question.correctChoice}

Respond in JSON: {"correct_answer": "A|B|C|D", "confidence": 0.95, "reasoning": "Brief explanation"}`;

          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini", // Faster and cheaper
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
            max_tokens: 200 // Limit tokens for speed
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (result.correct_answer !== question.correctChoice && result.confidence >= 0.8) {
            // Apply correction
            await db.update(items)
              .set({ correctChoice: result.correct_answer })
              .where(eq(items.id, question.id));
            
            return { type: 'corrected', question: question.id, from: question.correctChoice, to: result.correct_answer, confidence: result.confidence };
            
          } else if (result.correct_answer === question.correctChoice) {
            return { type: 'confirmed', question: question.id, answer: result.correct_answer, confidence: result.confidence };
            
          } else {
            return { type: 'low_confidence', question: question.id, confidence: result.confidence };
          }
          
        } catch (error) {
          return { type: 'error', question: question.id, error: error.message };
        }
      });
      
      // Wait for batch to complete
      const results = await Promise.all(promises);
      
      // Process results
      results.forEach(result => {
        processed++;
        
        if (result.type === 'corrected') {
          corrected++;
          console.log(`✅ [${processed}] ${result.question}: ${result.from} → ${result.to} (${Math.round(result.confidence * 100)}%)`);
        } else if (result.type === 'confirmed') {
          confirmed++;
          console.log(`✓ [${processed}] ${result.question}: ${result.answer} confirmed (${Math.round(result.confidence * 100)}%)`);
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.question}: ${result.error}`);
        } else {
          console.log(`⚠️ [${processed}] ${result.question}: Low confidence (${Math.round(result.confidence * 100)}%)`);
        }
      });
      
      // Progress updates every 50 questions
      if (processed % 50 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = remainingMath.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- Progress Update [${processed}/${remainingMath.length}] ---`);
        console.log(`Corrected: ${corrected} | Confirmed: ${confirmed} | Errors: ${errors}`);
        console.log(`Rate: ${rate.toFixed(1)} questions/sec | ETA: ${eta} minutes\n`);
      }
      
      // Small delay to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    const totalTime = (Date.now() - startTime) / 1000;
    
    console.log('\n=== FAST VALIDATION SUMMARY ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Corrections applied: ${corrected}`);
    console.log(`Answers confirmed: ${confirmed}`);
    console.log(`Errors encountered: ${errors}`);
    console.log(`Total time: ${Math.round(totalTime)} seconds`);
    console.log(`Average rate: ${(processed / totalTime).toFixed(1)} questions/second`);
    console.log(`Correction rate: ${Math.round((corrected / processed) * 100)}%`);
    
    // Save progress report
    const report = {
      type: 'fast_math_validation',
      timestamp: new Date().toISOString(),
      processed,
      corrected,
      confirmed,
      errors,
      totalTime,
      avgRate: processed / totalTime,
      correctionRate: Math.round((corrected / processed) * 100)
    };
    
    const reportFile = path.join(process.cwd(), 'out', 'fast-math-validation.json');
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    console.log(`\nReport saved: ${reportFile}`);
    
    console.log('\n✅ Fast math validation batch completed!');
    console.log('Run again to process more questions if needed.');
    
  } catch (error) {
    console.error('Error in fast math validation:', error);
  }
}

fastMathValidator().catch(console.error);
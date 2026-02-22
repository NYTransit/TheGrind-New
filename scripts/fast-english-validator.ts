#!/usr/bin/env tsx

/**
 * Fast English Answer Validator - Optimized for Speed
 * Uses GPT-4o-mini for all 4,000 English questions
 * Designed to run in parallel with math validator
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function fastEnglishValidator() {
  console.log('=== FAST ENGLISH VALIDATOR - GPT-4o-mini ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql } = await import('drizzle-orm');

  let processed = 0;
  let corrected = 0;
  let confirmed = 0;
  let errors = 0;
  
  try {
    // Get all English questions for validation
    console.log('Loading English questions...');
    
    const englishQuestions = await db.select().from(items)
      .where(eq(items.section, 'english'))
      .limit(2500); // Process large batch
    
    console.log(`Found ${englishQuestions.length} English questions to validate`);
    console.log('Sample IDs:', englishQuestions.slice(0, 3).map(q => q.id));
    
    if (englishQuestions.length === 0) {
      console.log('No English questions found.');
      return;
    }
    
    console.log('\nStarting fast English validation process...\n');
    const startTime = Date.now();
    
    // Process in parallel batches for speed
    const BATCH_SIZE = 6; // Slightly larger batch for English
    
    for (let i = 0; i < englishQuestions.length; i += BATCH_SIZE) {
      const batch = englishQuestions.slice(i, i + BATCH_SIZE);
      
      // Process batch in parallel
      const promises = batch.map(async (question) => {
        try {
          // Handle passage-based questions
          const questionText = question.passageHtml 
            ? `Passage: ${question.passageHtml}\n\nQuestion: ${question.stemHtml}`
            : `Question: ${question.stemHtml}`;
          
          const prompt = `Validate this SAT English/Reading question:

${questionText}

A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current answer: ${question.correctChoice}

For Reading Comprehension questions, focus on:
- Evidence from the passage
- Author's purpose/tone
- Vocabulary in context
- Main ideas and details

Respond in JSON: {"correct_answer": "A|B|C|D", "confidence": 0.95, "reasoning": "Brief explanation with evidence"}`;

          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini", // Fast and efficient
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
            max_tokens: 300 // Slightly more for reading explanations
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (result.correct_answer !== question.correctChoice && result.confidence >= 0.85) {
            // Apply correction for high confidence changes
            await db.update(items)
              .set({ correctChoice: result.correct_answer })
              .where(eq(items.id, question.id));
            
            return { 
              type: 'corrected', 
              question: question.id, 
              from: question.correctChoice, 
              to: result.correct_answer, 
              confidence: result.confidence,
              reasoning: result.reasoning?.substring(0, 50) + '...'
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
              confidence: result.confidence,
              suggested: result.correct_answer
            };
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
          console.log(`✅ [${processed}] ${result.question}: ${result.from} → ${result.to} (${Math.round(result.confidence * 100)}%) - ${result.reasoning}`);
        } else if (result.type === 'confirmed') {
          confirmed++;
          console.log(`✓ [${processed}] ${result.question}: ${result.answer} confirmed (${Math.round(result.confidence * 100)}%)`);
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.question}: ${result.error}`);
        } else {
          console.log(`⚠️ [${processed}] ${result.question}: Low confidence (${Math.round(result.confidence * 100)}%) suggested: ${result.suggested}`);
        }
      });
      
      // Progress updates every 60 questions
      if (processed % 60 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = englishQuestions.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- ENGLISH Progress Update [${processed}/${englishQuestions.length}] ---`);
        console.log(`Corrected: ${corrected} | Confirmed: ${confirmed} | Errors: ${errors}`);
        console.log(`Rate: ${rate.toFixed(1)} questions/sec | ETA: ${eta} minutes\n`);
      }
      
      // Small delay to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    
    const totalTime = (Date.now() - startTime) / 1000;
    
    console.log('\n=== ENGLISH VALIDATION SUMMARY ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Corrections applied: ${corrected}`);
    console.log(`Answers confirmed: ${confirmed}`);
    console.log(`Errors encountered: ${errors}`);
    console.log(`Total time: ${Math.round(totalTime)} seconds`);
    console.log(`Average rate: ${(processed / totalTime).toFixed(1)} questions/second`);
    console.log(`Correction rate: ${Math.round((corrected / processed) * 100)}%`);
    
    // Save progress report
    const report = {
      type: 'fast_english_validation',
      timestamp: new Date().toISOString(),
      processed,
      corrected,
      confirmed,
      errors,
      totalTime,
      avgRate: processed / totalTime,
      correctionRate: Math.round((corrected / processed) * 100)
    };
    
    const reportFile = path.join(process.cwd(), 'out', 'fast-english-validation.json');
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    console.log(`\nReport saved: ${reportFile}`);
    
    console.log('\n✅ Fast English validation batch completed!');
    console.log('Run again to process more questions if needed.');
    
  } catch (error) {
    console.error('Error in fast English validation:', error);
  }
}

fastEnglishValidator().catch(console.error);
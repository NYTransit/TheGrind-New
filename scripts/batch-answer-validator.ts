#!/usr/bin/env tsx

/**
 * Batch Answer Validation - Fix incorrect answer keys using GPT-4o
 */

import OpenAI from 'openai';

async function batchAnswerValidator() {
  console.log('=== BATCH ANSWER VALIDATION - FIXING INCORRECT KEYS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql } = await import('drizzle-orm');

  const BATCH_SIZE = 100;

  try {
    // Get total math questions (focus on math first since 97% are incorrect)
    const totalMath = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math'
      AND correct_choice IS NOT NULL
    `);

    const totalCount = totalMath.rows[0].count;
    const totalBatches = Math.ceil(totalCount / BATCH_SIZE);
    
    console.log(`Total math questions to validate: ${totalCount}`);
    console.log(`Processing in ${totalBatches} batches of ${BATCH_SIZE} questions\n`);

    let totalProcessed = 0;
    let totalCorrected = 0;
    let totalConfirmed = 0;

    // Process each batch
    for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
      console.log(`\n🚀 VALIDATING BATCH ${batchNum}/${totalBatches}`);
      
      // Get batch of math questions
      const batchQuestions = await db.execute(sql`
        SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice, subskill
        FROM items 
        WHERE section = 'math'
        AND correct_choice IS NOT NULL
        ORDER BY id
        LIMIT ${BATCH_SIZE} OFFSET ${(batchNum - 1) * BATCH_SIZE}
      `);

      if (batchQuestions.rows.length === 0) {
        console.log('✅ No more questions to validate!');
        break;
      }

      console.log(`Validating ${batchQuestions.rows.length} questions in batch ${batchNum}`);
      
      const batchStart = Date.now();
      let batchProcessed = 0;
      let batchCorrected = 0;
      let batchConfirmed = 0;
      let batchErrors = 0;

      // Process in smaller chunks within batch
      const CHUNK_SIZE = 5;
      
      for (let i = 0; i < batchQuestions.rows.length; i += CHUNK_SIZE) {
        const chunk = batchQuestions.rows.slice(i, i + CHUNK_SIZE);
        
        const promises = chunk.map(async (row) => {
          try {
            const prompt = `Solve this SAT math problem step-by-step and determine the correct answer:

${row.stem_html}

A) ${row.choice_a}
B) ${row.choice_b}  
C) ${row.choice_c}
D) ${row.choice_d}

Current stored answer: ${row.correct_choice}
Domain: ${row.subskill || 'Math'}

Solve this mathematically step-by-step. Show your work and determine if the stored answer is correct.

Return: ANSWER:A/B/C/D CONFIDENCE:0.95 STATUS:CORRECT/INCORRECT REASONING:brief explanation`;

            const response = await openai.chat.completions.create({
              model: "gpt-4o", // Using GPT-4o for math accuracy
              messages: [{ role: "user", content: prompt }],
              temperature: 0.1,
              max_tokens: 400
            });

            const content = response.choices[0].message.content!;
            
            // Parse response
            const answerMatch = content.match(/ANSWER:([ABCD])/);
            const confidenceMatch = content.match(/CONFIDENCE:([\d.]+)/);
            const statusMatch = content.match(/STATUS:(CORRECT|INCORRECT)/);
            const reasoningMatch = content.match(/REASONING:(.+)/);
            
            const aiAnswer = answerMatch ? answerMatch[1] : null;
            const confidence = confidenceMatch ? parseFloat(confidenceMatch[1]) : 0;
            const status = statusMatch ? statusMatch[1] : 'UNKNOWN';
            const reasoning = reasoningMatch ? reasoningMatch[1].trim() : 'No reasoning provided';

            if (aiAnswer && confidence >= 0.8) {
              if (aiAnswer !== row.correct_choice && status === 'INCORRECT') {
                // Update incorrect answer
                await db.execute(sql`
                  UPDATE items 
                  SET correct_choice = ${aiAnswer}
                  WHERE id = ${row.id}
                `);
                
                return {
                  type: 'corrected',
                  id: row.id,
                  oldAnswer: row.correct_choice,
                  newAnswer: aiAnswer,
                  confidence,
                  reasoning
                };
              } else if (aiAnswer === row.correct_choice && status === 'CORRECT') {
                return {
                  type: 'confirmed',
                  id: row.id,
                  answer: aiAnswer,
                  confidence
                };
              } else {
                return {
                  type: 'mismatch',
                  id: row.id,
                  stored: row.correct_choice,
                  ai: aiAnswer,
                  status
                };
              }
            } else {
              return { type: 'low_confidence', id: row.id, confidence };
            }
            
          } catch (error) {
            return { type: 'error', id: row.id, error: error.message };
          }
        });

        const results = await Promise.all(promises);
        
        results.forEach(result => {
          batchProcessed++;
          totalProcessed++;
          
          if (result.type === 'corrected') {
            batchCorrected++;
            totalCorrected++;
            console.log(`🔧 [${totalProcessed}] ${result.id}: ${result.oldAnswer} → ${result.newAnswer} (${Math.round(result.confidence * 100)}%)`);
          } else if (result.type === 'confirmed') {
            batchConfirmed++;
            totalConfirmed++;
            if (batchConfirmed % 20 === 0) {
              console.log(`✅ [${totalProcessed}] ${result.id}: Confirmed ${result.answer} (${Math.round(result.confidence * 100)}%)`);
            }
          } else if (result.type === 'error') {
            batchErrors++;
            console.log(`❌ [${totalProcessed}] ${result.id}: ${result.error}`);
          }
        });

        // Progress within batch
        if (batchProcessed % 25 === 0) {
          const progress = Math.round((batchProcessed / batchQuestions.rows.length) * 100);
          console.log(`  Batch ${batchNum} progress: ${batchProcessed}/${batchQuestions.rows.length} (${progress}%)`);
        }

        // Rate limiting for GPT-4o
        await new Promise(resolve => setTimeout(resolve, 300));
      }

      const batchTime = (Date.now() - batchStart) / 1000;
      const batchRate = batchProcessed / batchTime;
      
      console.log(`\n✅ BATCH ${batchNum} COMPLETE`);
      console.log(`Processed: ${batchProcessed} | Corrected: ${batchCorrected} | Confirmed: ${batchConfirmed} | Errors: ${batchErrors}`);
      console.log(`Time: ${Math.round(batchTime)}s | Rate: ${batchRate.toFixed(1)}/sec`);
      
      // Overall progress
      const correctionRate = Math.round((totalCorrected / totalProcessed) * 100);
      console.log(`\n📊 OVERALL PROGRESS: ${totalProcessed} validated | ${totalCorrected} corrected (${correctionRate}%)`);
    }

    console.log('\n🎯 ANSWER VALIDATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed}`);
    console.log(`Total corrected: ${totalCorrected}`);
    console.log(`Total confirmed: ${totalConfirmed}`);
    console.log(`Correction rate: ${Math.round((totalCorrected / totalProcessed) * 100)}%`);
    
    console.log('\n🎓 STUDENT IMPACT:');
    console.log(`✅ Fixed ${totalCorrected} questions - students now get correct scoring!`);
    console.log(`✅ Confirmed ${totalConfirmed} questions were already correct`);

  } catch (error) {
    console.error('Error in batch answer validation:', error);
  }
}

batchAnswerValidator().catch(console.error);
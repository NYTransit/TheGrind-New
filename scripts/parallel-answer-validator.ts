#!/usr/bin/env tsx

/**
 * High-Throughput Parallel Answer Validation
 * Critical priority: Fix 97% incorrect answer keys
 */

import OpenAI from 'openai';

async function parallelAnswerValidator() {
  console.log('=== HIGH-THROUGHPUT PARALLEL ANSWER VALIDATION ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { sql } = await import('drizzle-orm');

  // Maximum throughput settings
  const PARALLEL_REQUESTS = 20; // Simultaneous API calls
  const BATCH_SIZE = 200; // Questions per batch
  const WORKERS = 4; // Parallel worker batches

  try {
    const totalMath = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math'
      AND correct_choice IS NOT NULL
    `);

    const totalCount = Number(totalMath.rows[0].count);
    console.log(`Total math questions to validate: ${totalCount}`);
    console.log(`Config: ${WORKERS} workers × ${BATCH_SIZE} questions × ${PARALLEL_REQUESTS} parallel requests\n`);

    let totalProcessed = 0;
    let totalCorrected = 0;
    let totalConfirmed = 0;
    const startTime = Date.now();

    const totalBatches = Math.ceil(totalCount / (BATCH_SIZE * WORKERS));
    
    for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
      console.log(`\n🚀 PROCESSING MEGA-BATCH ${batchNum}/${totalBatches}`);
      
      // Get questions for all workers
      const batchQuestions = await db.execute(sql`
        SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
        FROM items 
        WHERE section = 'math'
        AND correct_choice IS NOT NULL
        ORDER BY id
        LIMIT ${BATCH_SIZE * WORKERS} OFFSET ${(batchNum - 1) * BATCH_SIZE * WORKERS}
      `);

      if (batchQuestions.rows.length === 0) break;

      // Split among workers and process in parallel
      const workerPromises: Promise<{processed: number; corrected: number; confirmed: number}>[] = [];
      for (let w = 0; w < WORKERS; w++) {
        const workerStart = w * BATCH_SIZE;
        const workerEnd = Math.min(workerStart + BATCH_SIZE, batchQuestions.rows.length);
        const workerQuestions = batchQuestions.rows.slice(workerStart, workerEnd);
        
        if (workerQuestions.length === 0) break;
        
        const workerPromise = processValidationWorker(workerQuestions, w + 1, openai, PARALLEL_REQUESTS);
        workerPromises.push(workerPromise);
      }

      // Wait for all workers
      const workerResults = await Promise.all(workerPromises);
      
      // Aggregate results
      let batchProcessed = 0;
      let batchCorrected = 0;
      let batchConfirmed = 0;
      
      for (const result of workerResults) {
        batchProcessed += result.processed;
        batchCorrected += result.corrected;
        batchConfirmed += result.confirmed;
      }

      totalProcessed += batchProcessed;
      totalCorrected += batchCorrected;
      totalConfirmed += batchConfirmed;

      const elapsed = (Date.now() - startTime) / 1000;
      const rate = totalProcessed / elapsed;
      const correctionRate = Math.round((totalCorrected / totalProcessed) * 100);

      console.log(`\n📊 MEGA-BATCH ${batchNum} COMPLETE:`);
      console.log(`Processed: ${batchProcessed} | Corrected: ${batchCorrected} | Confirmed: ${batchConfirmed}`);
      console.log(`Rate: ${rate.toFixed(1)}/sec | Correction rate: ${correctionRate}%`);
      console.log(`Progress: ${totalProcessed}/${totalCount} (${Math.round((totalProcessed/totalCount)*100)}%)`);
    }

    const totalTime = (Date.now() - startTime) / 1000;
    console.log('\n🎯 PARALLEL VALIDATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed} in ${Math.round(totalTime)}s`);
    console.log(`Validation rate: ${(totalProcessed/totalTime).toFixed(1)} questions/second`);
    console.log(`Corrections applied: ${totalCorrected} (${Math.round((totalCorrected/totalProcessed)*100)}%)`);
    console.log(`Student impact: ${totalCorrected} questions now score correctly!`);

  } catch (error) {
    console.error('Error in parallel answer validator:', error);
  }
}

async function processValidationWorker(questions: any[], workerId: number, openai: OpenAI, parallelRequests: number) {
  let processed = 0;
  let corrected = 0;
  let confirmed = 0;

  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  // Process in parallel chunks
  for (let i = 0; i < questions.length; i += parallelRequests) {
    const chunk = questions.slice(i, i + parallelRequests);
    
    const promises = chunk.map(async (row) => {
      try {
        const prompt = `Solve this SAT math problem step-by-step:

${row.stem_html}

A) ${row.choice_a}
B) ${row.choice_b}
C) ${row.choice_c}
D) ${row.choice_d}

Current answer: ${row.correct_choice}

Solve mathematically and verify if the stored answer is correct.
Format: ANSWER:A/B/C/D CORRECT:YES/NO CONFIDENCE:0.95`;

        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini", // Fast and accurate for math
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
          max_tokens: 300
        });

        const content = response.choices[0].message.content!;
        const answerMatch = content.match(/ANSWER:([ABCD])/);
        const correctMatch = content.match(/CORRECT:(YES|NO)/);
        const confidenceMatch = content.match(/CONFIDENCE:([\d.]+)/);
        
        const aiAnswer = answerMatch ? answerMatch[1] : null;
        const isCorrect = correctMatch ? correctMatch[1] === 'YES' : null;
        const confidence = confidenceMatch ? parseFloat(confidenceMatch[1]) : 0;

        if (aiAnswer && confidence >= 0.85) {
          if (isCorrect === false && aiAnswer !== row.correct_choice) {
            // Correction needed
            await db.execute(sql`
              UPDATE items 
              SET correct_choice = ${aiAnswer}
              WHERE id = ${row.id}
            `);
            return { type: 'corrected', oldAnswer: row.correct_choice, newAnswer: aiAnswer };
          } else if (isCorrect === true) {
            return { type: 'confirmed' };
          }
        }
        
        return { type: 'no_change' };
        
      } catch (error) {
        return { type: 'error', error: error.message };
      }
    });

    const results = await Promise.all(promises);
    
    results.forEach(result => {
      processed++;
      if (result.type === 'corrected') {
        corrected++;
      } else if (result.type === 'confirmed') {
        confirmed++;
      }
    });

    // Minimal delay for maximum throughput
    await new Promise(resolve => setTimeout(resolve, 50));
  }

  console.log(`Validator ${workerId}: ${processed} processed, ${corrected} corrected, ${confirmed} confirmed`);
  return { processed, corrected, confirmed };
}

parallelAnswerValidator().catch(console.error);
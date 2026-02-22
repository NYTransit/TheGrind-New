#!/usr/bin/env tsx

/**
 * High-Throughput Parallel Math Classification
 * Multiple workers processing simultaneously
 */

import OpenAI from 'openai';
import { cpus } from 'os';

async function parallelMathClassifier() {
  console.log('=== HIGH-THROUGHPUT PARALLEL MATH CLASSIFICATION ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql } = await import('drizzle-orm');

  // High-performance settings
  const WORKERS = Math.min(8, cpus().length); // Up to 8 parallel workers
  const BATCH_SIZE = 100; // Questions per worker batch
  const CHUNK_SIZE = 10; // Parallel API calls per worker

  try {
    // Get total untagged math questions
    const untaggedCount = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (subskill IS NULL OR subskill = '')
    `);

    const totalUntagged = Number(untaggedCount.rows[0].count);
    console.log(`Total untagged math questions: ${totalUntagged}`);
    console.log(`Workers: ${WORKERS} | Batch size: ${BATCH_SIZE} | Chunk size: ${CHUNK_SIZE}\n`);

    if (totalUntagged === 0) {
      console.log('✅ All math questions already classified!');
      return;
    }

    let totalProcessed = 0;
    let totalClassified = 0;
    let totalErrors = 0;
    const startTime = Date.now();

    // Process in worker batches
    const totalBatches = Math.ceil(totalUntagged / (BATCH_SIZE * WORKERS));
    
    for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
      console.log(`\n🚀 PROCESSING WORKER BATCH ${batchNum}/${totalBatches}`);
      
      // Get questions for all workers
      const batchQuestions = await db.execute(sql`
        SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d
        FROM items 
        WHERE section = 'math' 
        AND (subskill IS NULL OR subskill = '')
        ORDER BY id
        LIMIT ${BATCH_SIZE * WORKERS} OFFSET ${(batchNum - 1) * BATCH_SIZE * WORKERS}
      `);

      if (batchQuestions.rows.length === 0) break;

      // Split questions among workers
      const workerPromises: Promise<{processed: number; classified: number; errors: number}>[] = [];
      for (let w = 0; w < WORKERS; w++) {
        const workerStart = w * BATCH_SIZE;
        const workerEnd = Math.min(workerStart + BATCH_SIZE, batchQuestions.rows.length);
        const workerQuestions = batchQuestions.rows.slice(workerStart, workerEnd);
        
        if (workerQuestions.length === 0) break;

        const workerPromise = processWorkerBatch(workerQuestions, w + 1, openai, CHUNK_SIZE);
        workerPromises.push(workerPromise);
      }

      // Wait for all workers to complete
      const workerResults = await Promise.all(workerPromises);
      
      // Aggregate results
      let batchProcessed = 0;
      let batchClassified = 0;
      let batchErrors = 0;
      
      for (const result of workerResults) {
        batchProcessed += result.processed;
        batchClassified += result.classified;
        batchErrors += result.errors;
      }

      totalProcessed += batchProcessed;
      totalClassified += batchClassified;
      totalErrors += batchErrors;

      const elapsed = (Date.now() - startTime) / 1000;
      const rate = totalProcessed / elapsed;
      const remaining = totalUntagged - totalProcessed;
      const eta = remaining / rate;

      console.log(`\n📊 BATCH ${batchNum} COMPLETE:`);
      console.log(`Processed: ${batchProcessed} | Classified: ${batchClassified} | Errors: ${batchErrors}`);
      console.log(`Rate: ${rate.toFixed(1)}/sec | ETA: ${Math.round(eta/60)} minutes`);
      console.log(`Overall: ${totalProcessed}/${totalUntagged} (${Math.round((totalProcessed/totalUntagged)*100)}%)`);
    }

    const totalTime = (Date.now() - startTime) / 1000;
    console.log('\n🎯 PARALLEL CLASSIFICATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed} in ${Math.round(totalTime)}s`);
    console.log(`Classification rate: ${(totalProcessed/totalTime).toFixed(1)} questions/second`);
    console.log(`Success rate: ${Math.round((totalClassified/totalProcessed)*100)}%`);

  } catch (error) {
    console.error('Error in parallel math classifier:', error);
  }
}

async function processWorkerBatch(questions: any[], workerId: number, openai: OpenAI, chunkSize: number) {
  let processed = 0;
  let classified = 0;
  let errors = 0;

  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql } = await import('drizzle-orm');

  // Process in chunks for parallel API calls
  for (let i = 0; i < questions.length; i += chunkSize) {
    const chunk = questions.slice(i, i + chunkSize);
    
    const promises = chunk.map(async (row) => {
      try {
        const prompt = `Classify this SAT math question into the correct domain:

${row.stem_html}

A) ${row.choice_a}
B) ${row.choice_b}
C) ${row.choice_c}
D) ${row.choice_d}

Domains: Linear equations, Linear inequalities, Systems of linear equations, Functions, Quadratic equations, Exponential functions, Polynomials, Rational expressions, Radical expressions, Trigonometry, Geometry, Statistics, Probability, Data analysis, Number theory, Percentages

Return only the domain name.`;

        const response = await openai.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
          max_tokens: 50
        });

        const domain = response.choices[0].message.content?.trim();
        
        if (domain) {
          await db.execute(sql`
            UPDATE items 
            SET subskill = ${domain}
            WHERE id = ${row.id}
          `);
          return { type: 'success', domain };
        } else {
          return { type: 'no_domain' };
        }
        
      } catch (error) {
        return { type: 'error', error: error.message };
      }
    });

    const results = await Promise.all(promises);
    
    results.forEach(result => {
      processed++;
      if (result.type === 'success') {
        classified++;
      } else if (result.type === 'error') {
        errors++;
      }
    });

    // Rate limiting - shorter delay for high throughput
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log(`Worker ${workerId}: ${processed} processed, ${classified} classified, ${errors} errors`);
  return { processed, classified, errors };
}

parallelMathClassifier().catch(console.error);
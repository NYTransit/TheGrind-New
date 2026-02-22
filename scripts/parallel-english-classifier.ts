#!/usr/bin/env tsx

/**
 * High-Throughput Parallel English Classification
 * Process 4000 English questions rapidly
 */

import OpenAI from 'openai';

async function parallelEnglishClassifier() {
  console.log('=== HIGH-THROUGHPUT PARALLEL ENGLISH CLASSIFICATION ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  // Ultra-high-performance settings for English with multiple models
  const PARALLEL_REQUESTS = 25; // Simultaneous API calls
  const BATCH_SIZE = 200; // Questions per batch
  const WORKERS = 8; // Parallel worker batches
  
  // Multiple OpenAI models for speed optimization
  const OPENAI_MODELS = [
    'gpt-4o-mini',
    'gpt-4o-mini', 
    'gpt-4o',
    'gpt-4o-mini'
  ];

  try {
    const untaggedCount = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english' 
      AND subskill NOT IN ('Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas')
    `);

    const totalUntagged = Number(untaggedCount.rows[0].count);
    console.log(`Total untagged English questions: ${totalUntagged}`);
    console.log(`Config: ${WORKERS} workers × ${BATCH_SIZE} questions × ${PARALLEL_REQUESTS} parallel requests\n`);

    if (totalUntagged === 0) {
      console.log('✅ All English questions already classified!');
      return;
    }

    let totalProcessed = 0;
    let totalClassified = 0;
    const startTime = Date.now();

    const totalBatches = Math.ceil(totalUntagged / (BATCH_SIZE * WORKERS));
    
    for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
      console.log(`\n🚀 PROCESSING ENGLISH BATCH ${batchNum}/${totalBatches}`);
      
      const batchQuestions = await db.execute(sql`
        SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d
        FROM items 
        WHERE section = 'english'
        AND subskill NOT IN ('Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas')
        ORDER BY id
        LIMIT ${BATCH_SIZE * WORKERS} OFFSET ${(batchNum - 1) * BATCH_SIZE * WORKERS}
      `);

      if (batchQuestions.rows.length === 0) break;

      // Split among workers and process in parallel
      const workerPromises: Promise<{processed: number; classified: number}>[] = [];
      for (let w = 0; w < WORKERS; w++) {
        const workerStart = w * BATCH_SIZE;
        const workerEnd = Math.min(workerStart + BATCH_SIZE, batchQuestions.rows.length);
        const workerQuestions = batchQuestions.rows.slice(workerStart, workerEnd);
        
        if (workerQuestions.length === 0) break;
        
        const modelToUse = OPENAI_MODELS[w % OPENAI_MODELS.length];
        const workerPromise = processEnglishWorker(workerQuestions, w + 1, openai, PARALLEL_REQUESTS, modelToUse);
        workerPromises.push(workerPromise);
      }

      const workerResults = await Promise.all(workerPromises);
      
      let batchProcessed = 0;
      let batchClassified = 0;
      
      for (const result of workerResults) {
        batchProcessed += result.processed;
        batchClassified += result.classified;
      }

      totalProcessed += batchProcessed;
      totalClassified += batchClassified;

      const elapsed = (Date.now() - startTime) / 1000;
      const rate = totalProcessed / elapsed;

      console.log(`\n📊 ENGLISH BATCH ${batchNum} COMPLETE:`);
      console.log(`Processed: ${batchProcessed} | Classified: ${batchClassified}`);
      console.log(`Rate: ${rate.toFixed(1)}/sec | Progress: ${totalProcessed}/${totalUntagged} (${Math.round((totalProcessed/totalUntagged)*100)}%)`);
    }

    const totalTime = (Date.now() - startTime) / 1000;
    console.log('\n🎯 PARALLEL ENGLISH CLASSIFICATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed} in ${Math.round(totalTime)}s`);
    console.log(`Classification rate: ${(totalProcessed/totalTime).toFixed(1)} questions/second`);

  } catch (error) {
    console.error('Error in parallel English classifier:', error);
  }
}

async function processEnglishWorker(questions: any[], workerId: number, openai: OpenAI, parallelRequests: number, model: string = 'gpt-4o-mini') {
  let processed = 0;
  let classified = 0;

  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  for (let i = 0; i < questions.length; i += parallelRequests) {
    const chunk = questions.slice(i, i + parallelRequests);
    
    const promises = chunk.map(async (row) => {
      try {
        const prompt = `Classify this SAT English question into the correct domain:

${row.stem_html}

A) ${row.choice_a}
B) ${row.choice_b}
C) ${row.choice_c}
D) ${row.choice_d}

Choose from these 4 SAT English domains:
- Reading Comprehension
- Vocabulary in Context  
- Writing Conventions
- Expression of Ideas

Return only the domain name.`;

        const response = await openai.chat.completions.create({
          model: model, // Dynamic model selection for speed
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
          max_tokens: 50
        });

        const domain = response.choices[0].message.content?.trim();
        
        const validDomains = ['Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'];
        
        if (domain && validDomains.includes(domain)) {
          await db.execute(sql`
            UPDATE items 
            SET subskill = ${domain}
            WHERE id = ${row.id}
          `);
          return { type: 'success', domain };
        } else {
          return { type: 'invalid_domain', attempted: domain };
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
      }
    });

    await new Promise(resolve => setTimeout(resolve, 80));
  }

  console.log(`English Worker ${workerId}: ${processed} processed, ${classified} classified`);
  return { processed, classified };
}

parallelEnglishClassifier().catch(console.error);
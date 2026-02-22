#!/usr/bin/env tsx

/**
 * Final Batch Classification - Complete remaining questions
 * Process in batches of 500 with high-throughput parallel workers
 */

import OpenAI from 'openai';

async function finalBatchClassifier() {
  console.log('=== FINAL BATCH CLASSIFICATION SYSTEM ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  // High-performance configuration
  const BATCH_SIZE = 500;
  const WORKERS = 8;
  const PARALLEL_REQUESTS = 20;
  
  // Multiple models for load distribution
  const MODELS = ['gpt-4o-mini', 'gpt-4o-mini', 'gpt-4o', 'gpt-4o-mini'];

  try {
    // Check remaining math questions
    const mathRemaining = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (subskill IS NULL OR subskill = '')
    `);

    // Check remaining English questions
    const englishRemaining = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english' 
      AND subskill NOT IN ('Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas')
    `);

    const mathCount = Number(mathRemaining.rows[0].count);
    const englishCount = Number(englishRemaining.rows[0].count);
    
    console.log(`Remaining Math: ${mathCount} questions`);
    console.log(`Remaining English: ${englishCount} questions`);
    console.log(`Total Remaining: ${mathCount + englishCount} questions\n`);

    const startTime = Date.now();
    let totalProcessed = 0;

    // Process Math in batches of 500
    if (mathCount > 0) {
      console.log('🔢 PROCESSING MATH CLASSIFICATION\n');
      const mathBatches = Math.ceil(mathCount / BATCH_SIZE);
      
      for (let batch = 1; batch <= mathBatches; batch++) {
        console.log(`📊 Math Batch ${batch}/${mathBatches} (up to ${BATCH_SIZE} questions)`);
        
        const questions = await db.execute(sql`
          SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d
          FROM items 
          WHERE section = 'math' 
          AND (subskill IS NULL OR subskill = '')
          ORDER BY id
          LIMIT ${BATCH_SIZE}
        `);

        if (questions.rows.length === 0) break;

        const processed = await processBatch(questions.rows, 'math', openai, WORKERS, PARALLEL_REQUESTS, MODELS);
        totalProcessed += processed;
        
        const elapsed = (Date.now() - startTime) / 1000;
        console.log(`✅ Math Batch ${batch} Complete: ${processed} questions (${(totalProcessed/elapsed).toFixed(1)}/sec)\n`);
      }
    }

    // Process English in batches of 500
    if (englishCount > 0) {
      console.log('📚 PROCESSING ENGLISH CLASSIFICATION\n');
      const englishBatches = Math.ceil(englishCount / BATCH_SIZE);
      
      for (let batch = 1; batch <= englishBatches; batch++) {
        console.log(`📊 English Batch ${batch}/${englishBatches} (up to ${BATCH_SIZE} questions)`);
        
        const questions = await db.execute(sql`
          SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d
          FROM items 
          WHERE section = 'english' 
          AND subskill NOT IN ('Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas')
          ORDER BY id
          LIMIT ${BATCH_SIZE}
        `);

        if (questions.rows.length === 0) break;

        const processed = await processBatch(questions.rows, 'english', openai, WORKERS, PARALLEL_REQUESTS, MODELS);
        totalProcessed += processed;
        
        const elapsed = (Date.now() - startTime) / 1000;
        console.log(`✅ English Batch ${batch} Complete: ${processed} questions (${(totalProcessed/elapsed).toFixed(1)}/sec)\n`);
      }
    }

    const totalTime = (Date.now() - startTime) / 1000;
    console.log('🎯 FINAL CLASSIFICATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed} questions in ${Math.round(totalTime)}s`);
    console.log(`Average rate: ${(totalProcessed/totalTime).toFixed(1)} questions/second`);

  } catch (error) {
    console.error('Error in final batch classifier:', error);
  }
}

async function processBatch(questions: any[], section: string, openai: OpenAI, workers: number, parallelRequests: number, models: string[]) {
  const workerPromises: Promise<{processed: number; workerId: number}>[] = [];
  const questionsPerWorker = Math.ceil(questions.length / workers);

  for (let w = 0; w < workers; w++) {
    const start = w * questionsPerWorker;
    const end = Math.min(start + questionsPerWorker, questions.length);
    const workerQuestions = questions.slice(start, end);
    
    if (workerQuestions.length === 0) break;
    
    const model = models[w % models.length];
    const promise = processWorker(workerQuestions, section, openai, parallelRequests, model, w + 1);
    workerPromises.push(promise);
  }

  const results = await Promise.all(workerPromises);
  return results.reduce((sum, result) => sum + result.processed, 0);
}

async function processWorker(questions: any[], section: string, openai: OpenAI, parallelRequests: number, model: string, workerId: number) {
  let processed = 0;
  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  const prompt = section === 'math' 
    ? getMathPrompt()
    : getEnglishPrompt();

  for (let i = 0; i < questions.length; i += parallelRequests) {
    const chunk = questions.slice(i, i + parallelRequests);
    
    const promises = chunk.map(async (question) => {
      try {
        const fullPrompt = `${prompt}

${question.stem_html}

A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

Return only the ${section === 'math' ? 'skill' : 'domain'} name.`;

        const response = await openai.chat.completions.create({
          model: model,
          messages: [{ role: "user", content: fullPrompt }],
          temperature: 0.1,
          max_tokens: 50
        });

        const classification = response.choices[0].message.content?.trim();
        const validClassifications = section === 'math' 
          ? ['Algebra', 'Advanced Math', 'Geometry', 'Problem-Solving and Data Analysis']
          : ['Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'];
        
        if (classification && validClassifications.includes(classification)) {
          await db.execute(sql`
            UPDATE items 
            SET subskill = ${classification}
            WHERE id = ${question.id}
          `);
          return { success: true };
        }
        return { success: false, attempted: classification };
        
      } catch (error) {
        return { success: false, error: error.message };
      }
    });

    const results = await Promise.all(promises);
    processed += results.length;
    
    const successCount = results.filter(r => r.success).length;
    if (successCount < results.length) {
      console.log(`Worker ${workerId}: ${successCount}/${results.length} successful in chunk`);
    }
  }

  return { processed, workerId };
}

function getMathPrompt() {
  return `Classify this SAT Math question into the correct skill area:

Choose from these 4 SAT Math skills:
- Algebra (linear equations, inequalities, systems)
- Advanced Math (quadratics, exponentials, polynomials)  
- Geometry (area, volume, coordinates, trigonometry)
- Problem-Solving and Data Analysis (ratios, percentages, statistics)`;
}

function getEnglishPrompt() {
  return `Classify this SAT English question into the correct domain:

Choose from these 4 SAT English domains:
- Reading Comprehension (main ideas, inferences, evidence)
- Vocabulary in Context (word meanings, tone)
- Writing Conventions (grammar, punctuation, sentence structure)
- Expression of Ideas (organization, development, effective language)`;
}

// Auto-run the classification
finalBatchClassifier();
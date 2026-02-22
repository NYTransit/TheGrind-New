#!/usr/bin/env tsx

/**
 * Aggressive Final Classification - Optimized for difficult remaining questions
 * Uses enhanced prompts and multiple model strategies
 */

import OpenAI from 'openai';

async function aggressiveClassifier() {
  console.log('=== AGGRESSIVE FINAL CLASSIFICATION ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  // Optimized settings for difficult questions
  const BATCH_SIZE = 100; // Smaller batches for better focus
  const WORKERS = 4; // Fewer workers for better model consistency
  const PARALLEL_REQUESTS = 10; // Reduced to avoid rate limits
  
  // Use best models for stubborn questions
  const MODELS = ['gpt-4o', 'gpt-4o', 'gpt-4o-mini', 'gpt-4o'];

  try {
    // Process remaining math questions
    const mathRemaining = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (subskill IS NULL OR subskill = '')
    `);

    const englishRemaining = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english' 
      AND (subskill IS NULL OR subskill = '' OR subskill NOT IN ('Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'))
    `);

    const mathCount = Number(mathRemaining.rows[0].count);
    const englishCount = Number(englishRemaining.rows[0].count);
    
    console.log(`Remaining Math: ${mathCount} (difficult questions)`);
    console.log(`Remaining English: ${englishCount} (difficult questions)`);
    console.log(`Strategy: Enhanced prompts + GPT-4o focus\n`);

    const startTime = Date.now();
    let totalProcessed = 0;
    let totalClassified = 0;

    // Process math with enhanced strategy
    if (mathCount > 0) {
      console.log('🔥 AGGRESSIVE MATH CLASSIFICATION\n');
      const mathBatches = Math.ceil(mathCount / BATCH_SIZE);
      
      for (let batch = 1; batch <= mathBatches; batch++) {
        console.log(`📊 Enhanced Math Batch ${batch}/${mathBatches}`);
        
        const questions = await db.execute(sql`
          SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d
          FROM items 
          WHERE section = 'math' 
          AND (subskill IS NULL OR subskill = '')
          ORDER BY id
          LIMIT ${BATCH_SIZE}
        `);

        if (questions.rows.length === 0) break;

        const { processed, classified } = await processEnhancedBatch(questions.rows, 'math', openai, WORKERS, PARALLEL_REQUESTS, MODELS);
        totalProcessed += processed;
        totalClassified += classified;
        
        const elapsed = (Date.now() - startTime) / 1000;
        console.log(`✅ Math Batch ${batch}: ${classified}/${processed} classified (${(totalClassified/elapsed).toFixed(1)}/sec)\n`);
      }
    }

    // Process English with enhanced strategy
    if (englishCount > 0) {
      console.log('🔥 AGGRESSIVE ENGLISH CLASSIFICATION\n');
      const englishBatches = Math.ceil(englishCount / BATCH_SIZE);
      
      for (let batch = 1; batch <= englishBatches; batch++) {
        console.log(`📊 Enhanced English Batch ${batch}/${englishBatches}`);
        
        const questions = await db.execute(sql`
          SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d
          FROM items 
          WHERE section = 'english' 
          AND (subskill IS NULL OR subskill = '' OR subskill NOT IN ('Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'))
          ORDER BY id
          LIMIT ${BATCH_SIZE}
        `);

        if (questions.rows.length === 0) break;

        const { processed, classified } = await processEnhancedBatch(questions.rows, 'english', openai, WORKERS, PARALLEL_REQUESTS, MODELS);
        totalProcessed += processed;
        totalClassified += classified;
        
        const elapsed = (Date.now() - startTime) / 1000;
        console.log(`✅ English Batch ${batch}: ${classified}/${processed} classified (${(totalClassified/elapsed).toFixed(1)}/sec)\n`);
      }
    }

    const totalTime = (Date.now() - startTime) / 1000;
    console.log('🎯 AGGRESSIVE CLASSIFICATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed} | Classified: ${totalClassified}`);
    console.log(`Success rate: ${((totalClassified/totalProcessed)*100).toFixed(1)}%`);
    console.log(`Classification rate: ${(totalClassified/totalTime).toFixed(1)} successful/second`);

  } catch (error) {
    console.error('Error in aggressive classifier:', error);
  }
}

async function processEnhancedBatch(questions: any[], section: string, openai: OpenAI, workers: number, parallelRequests: number, models: string[]) {
  const workerPromises: Promise<{processed: number; classified: number}>[] = [];
  const questionsPerWorker = Math.ceil(questions.length / workers);

  for (let w = 0; w < workers; w++) {
    const start = w * questionsPerWorker;
    const end = Math.min(start + questionsPerWorker, questions.length);
    const workerQuestions = questions.slice(start, end);
    
    if (workerQuestions.length === 0) break;
    
    const model = models[w % models.length];
    const promise = processEnhancedWorker(workerQuestions, section, openai, parallelRequests, model, w + 1);
    workerPromises.push(promise);
  }

  const results = await Promise.all(workerPromises);
  return {
    processed: results.reduce((sum, result) => sum + result.processed, 0),
    classified: results.reduce((sum, result) => sum + result.classified, 0)
  };
}

async function processEnhancedWorker(questions: any[], section: string, openai: OpenAI, parallelRequests: number, model: string, workerId: number) {
  let processed = 0;
  let classified = 0;
  const { db } = await import('../server/db.js');
  const { sql } = await import('drizzle-orm');

  for (let i = 0; i < questions.length; i += parallelRequests) {
    const chunk = questions.slice(i, i + parallelRequests);
    
    const promises = chunk.map(async (question) => {
      try {
        const enhancedPrompt = getEnhancedPrompt(section, question);

        const response = await openai.chat.completions.create({
          model: model,
          messages: [
            { role: "system", content: "You are an expert SAT question classifier with deep understanding of academic domains." },
            { role: "user", content: enhancedPrompt }
          ],
          temperature: 0,
          max_tokens: 50
        });

        const classification = response.choices[0].message.content?.trim();
        const validClassifications = section === 'math' 
          ? ['Algebra', 'Advanced Math', 'Geometry', 'Problem-Solving and Data Analysis']
          : ['Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'];
        
        // Enhanced validation with fuzzy matching
        let finalClassification = null;
        if (classification) {
          // Exact match
          if (validClassifications.includes(classification)) {
            finalClassification = classification;
          } else {
            // Fuzzy matching for partial responses
            for (const valid of validClassifications) {
              if (classification.toLowerCase().includes(valid.toLowerCase()) || 
                  valid.toLowerCase().includes(classification.toLowerCase())) {
                finalClassification = valid;
                break;
              }
            }
          }
        }
        
        if (finalClassification) {
          await db.execute(sql`
            UPDATE items 
            SET subskill = ${finalClassification}
            WHERE id = ${question.id}
          `);
          return { success: true, classification: finalClassification };
        }
        
        return { success: false, attempted: classification };
        
      } catch (error) {
        return { success: false, error: error.message };
      }
    });

    const results = await Promise.all(promises);
    processed += results.length;
    classified += results.filter(r => r.success).length;
    
    const successCount = results.filter(r => r.success).length;
    if (successCount > 0) {
      console.log(`Worker ${workerId}: ${successCount}/${results.length} classified successfully`);
    }
  }

  return { processed, classified };
}

function getEnhancedPrompt(section: string, question: any): string {
  const content = `${question.stem_html}\n\nA) ${question.choice_a}\nB) ${question.choice_b}\nC) ${question.choice_c}\nD) ${question.choice_d}`;
  
  if (section === 'math') {
    return `TASK: Classify this SAT Math question into the most appropriate skill area.

QUESTION:
${content}

CLASSIFICATION OPTIONS:
1. Algebra - Linear equations, inequalities, systems of equations, algebraic expressions
2. Advanced Math - Quadratics, exponentials, polynomials, functions, complex numbers  
3. Geometry - Area, volume, angles, coordinates, trigonometry, spatial reasoning
4. Problem-Solving and Data Analysis - Ratios, percentages, statistics, probability, data interpretation

INSTRUCTIONS:
- Analyze the mathematical concepts and operations required
- Look for key indicators like variables, shapes, data tables, or word problems
- Consider what mathematical knowledge is being tested
- Respond with ONLY the exact classification name

CLASSIFICATION:`;
  } else {
    return `TASK: Classify this SAT English/Reading question into the most appropriate domain.

QUESTION:
${content}

CLASSIFICATION OPTIONS:
1. Reading Comprehension - Main ideas, inferences, author's purpose, evidence analysis
2. Vocabulary in Context - Word meanings, tone, rhetorical effects in passages
3. Writing Conventions - Grammar, punctuation, sentence structure, mechanics
4. Expression of Ideas - Organization, development, effective language use, style

INSTRUCTIONS:
- Analyze what skill is being tested by this question
- Look for grammar/punctuation issues (Writing Conventions)
- Check for vocabulary or word choice focus (Vocabulary in Context)  
- Consider if it asks about passage meaning or evidence (Reading Comprehension)
- See if it involves improving writing clarity or style (Expression of Ideas)
- Respond with ONLY the exact classification name

CLASSIFICATION:`;
  }
}

// Auto-run the classification
aggressiveClassifier();
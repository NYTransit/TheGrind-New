#!/usr/bin/env tsx

/**
 * Batch Math Classification - 500 questions per batch using GPT-3.5 Turbo
 */

import OpenAI from 'openai';

async function batchMathClassifier() {
  console.log('=== BATCH MATH CLASSIFICATION - 500 QUESTIONS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql } = await import('drizzle-orm');

  // 16 Canonical SAT Math Domains
  const CANONICAL_DOMAINS = [
    'Linear equations',
    'Linear inequalities', 
    'Functions',
    'Percentages',
    'Ratios, rates, and proportions',
    'Interpreting data in tables and graphs',
    'Systems of linear equations',
    'Geometry',
    'Higher-order equations',
    'Complex numbers',
    'Statistics and probability',
    'Exponents and radicals',
    'Coordinate geometry',
    'Quadratic equations',
    'Absolute value and inequalities',
    'Circles and parabolas'
  ];

  const BATCH_SIZE = 500;

  try {
    // Get total untagged math questions
    const totalUntagged = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (subskill IS NULL OR subskill = '')
    `);

    const totalCount = totalUntagged.rows[0].count;
    const totalBatches = Math.ceil(totalCount / BATCH_SIZE);
    
    console.log(`Total untagged math questions: ${totalCount}`);
    console.log(`Processing in ${totalBatches} batches of ${BATCH_SIZE} questions\n`);

    let totalProcessed = 0;
    let totalClassified = 0;

    // Process each batch
    for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
      console.log(`\n🚀 STARTING BATCH ${batchNum}/${totalBatches}`);
      
      // Get batch of untagged questions
      const batchQuestions = await db.select({
        id: items.id,
        stemHtml: items.stemHtml,
        choiceA: items.choiceA,
        choiceB: items.choiceB,
        choiceC: items.choiceC,
        choiceD: items.choiceD
      }).from(items)
        .where(sql`section = 'math' AND (subskill IS NULL OR subskill = '')`)
        .limit(BATCH_SIZE);

      if (batchQuestions.length === 0) {
        console.log('✅ No more untagged questions found!');
        break;
      }

      console.log(`Processing ${batchQuestions.length} questions in batch ${batchNum}`);
      
      const batchStart = Date.now();
      let batchProcessed = 0;
      let batchClassified = 0;
      let batchErrors = 0;

      // Process in smaller chunks within batch
      const CHUNK_SIZE = 3;
      
      for (let i = 0; i < batchQuestions.length; i += CHUNK_SIZE) {
        const chunk = batchQuestions.slice(i, i + CHUNK_SIZE);
        
        const promises = chunk.map(async (question) => {
          try {
            const prompt = `Classify this SAT math question into one of the 16 canonical domains.

Question: ${question.stemHtml}

A) ${question.choiceA}
B) ${question.choiceB}
C) ${question.choiceC}
D) ${question.choiceD}

16 Canonical Domains:
1. Linear equations - solving for x, basic algebra
2. Linear inequalities - <, >, ≤, ≥ with linear expressions
3. Systems of linear equations - multiple equations, matrices
4. Functions - f(x) notation, domain/range, composition
5. Ratios, rates, and proportions - word problems with ratios
6. Percentages - percent increase/decrease, tips, taxes
7. Interpreting data in tables and graphs - charts, data analysis
8. Statistics and probability - mean, median, probability calculations
9. Higher-order equations - polynomials degree 3+, sequences
10. Exponents and radicals - powers, roots, scientific notation
11. Geometry - area, volume, angles, triangles, circles
12. Quadratic equations - x², parabolas, factoring
13. Complex numbers - i, a+bi form, operations
14. Coordinate geometry - points, lines, distance formula
15. Absolute value and inequalities - |x| equations and inequalities
16. Circles and parabolas - circle equations, parabola properties

Choose the MOST specific domain that fits.

JSON: {"domain": "exact_domain_name", "confidence": 0.95}`;

            const response = await openai.chat.completions.create({
              model: "gpt-3.5-turbo",
              messages: [{ role: "user", content: prompt }],
              response_format: { type: "json_object" },
              temperature: 0.1,
              max_tokens: 100
            });

            const result = JSON.parse(response.choices[0].message.content!);
            
            if (CANONICAL_DOMAINS.includes(result.domain) && result.confidence >= 0.8) {
              await db.update(items)
                .set({ subskill: result.domain })
                .where(eq(items.id, question.id));
              
              return { type: 'classified', id: question.id, domain: result.domain };
            } else {
              return { type: 'low_confidence', id: question.id };
            }
            
          } catch (error) {
            return { type: 'error', id: question.id, error: error.message };
          }
        });

        const results = await Promise.all(promises);
        
        results.forEach(result => {
          batchProcessed++;
          totalProcessed++;
          
          if (result.type === 'classified') {
            batchClassified++;
            totalClassified++;
          } else if (result.type === 'error') {
            batchErrors++;
          }
        });

        // Progress within batch
        if (batchProcessed % 50 === 0) {
          const progress = Math.round((batchProcessed / batchQuestions.length) * 100);
          console.log(`  Batch ${batchNum} progress: ${batchProcessed}/${batchQuestions.length} (${progress}%)`);
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const batchTime = (Date.now() - batchStart) / 1000;
      const batchRate = batchProcessed / batchTime;
      
      console.log(`\n✅ BATCH ${batchNum} COMPLETE`);
      console.log(`Processed: ${batchProcessed} | Classified: ${batchClassified} | Errors: ${batchErrors}`);
      console.log(`Time: ${Math.round(batchTime)}s | Rate: ${batchRate.toFixed(1)}/sec`);
      console.log(`Success rate: ${Math.round((batchClassified / batchProcessed) * 100)}%`);
      
      // Overall progress
      console.log(`\n📊 OVERALL PROGRESS: ${totalClassified} questions classified`);
    }

    console.log('\n🎯 MATH BATCH CLASSIFICATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed}`);
    console.log(`Total classified: ${totalClassified}`);
    
    // Final verification
    const remainingUntagged = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (subskill IS NULL OR subskill = '')
    `);

    console.log(`Remaining untagged: ${remainingUntagged.rows[0].count} questions`);

  } catch (error) {
    console.error('Error in batch math classification:', error);
  }
}

batchMathClassifier().catch(console.error);
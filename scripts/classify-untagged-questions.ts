#!/usr/bin/env tsx

/**
 * Classify 5,369 untagged math questions using GPT-3.5 Turbo
 * Assign each to one of the 16 canonical domains
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function classifyUntaggedQuestions() {
  console.log('=== CLASSIFYING UNTAGGED MATH QUESTIONS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql, isNull, or } = await import('drizzle-orm');

  // 16 Canonical Math Domains
  const CANONICAL_DOMAINS = [
    'Linear equations',
    'Linear inequalities', 
    'Systems of linear equations',
    'Linear functions',
    'Ratios, rates, and proportions',
    'Percentages',
    'Interpreting data in tables and graphs',
    'Statistics',
    'Probability',
    'Quadratic equations',
    'Higher-order equations',
    'Exponents and radicals',
    'Functions',
    'Geometry',
    'Trigonometry',
    'Complex numbers'
  ];

  try {
    // Get untagged math questions
    console.log('Loading untagged math questions...');
    
    const untaggedQuestions = await db.select({
      id: items.id,
      stemHtml: items.stemHtml,
      choiceA: items.choiceA,
      choiceB: items.choiceB,
      choiceC: items.choiceC,
      choiceD: items.choiceD
    }).from(items)
      .where(and(
        eq(items.section, 'math'),
        or(
          isNull(items.subskill),
          eq(items.subskill, '')
        )
      ))
      .limit(3000); // Process in batches

    console.log(`Found ${untaggedQuestions.length} untagged math questions`);
    console.log('Using GPT-3.5 Turbo for classification\n');

    if (untaggedQuestions.length === 0) {
      console.log('No untagged questions found. Classification may be complete.');
      return;
    }

    const startTime = Date.now();
    let processed = 0;
    let classified = 0;
    let errors = 0;

    // Track domain distribution
    const domainCounts: Record<string, number> = {};
    CANONICAL_DOMAINS.forEach(domain => domainCounts[domain] = 0);

    // Process in batches for speed
    const BATCH_SIZE = 6;

    for (let i = 0; i < untaggedQuestions.length; i += BATCH_SIZE) {
      const batch = untaggedQuestions.slice(i, i + BATCH_SIZE);
      
      const promises = batch.map(async (question) => {
        try {
          const prompt = `Classify this SAT math question into one of the 16 domains.

Question: ${question.stemHtml.substring(0, 300)}...

A) ${question.choiceA}
B) ${question.choiceB}
C) ${question.choiceC}
D) ${question.choiceD}

16 Domains:
1. Linear equations - solving for x, basic algebra
2. Linear inequalities - <, >, ≤, ≥ with linear expressions
3. Systems of linear equations - multiple equations, matrices
4. Linear functions - f(x) = mx + b, graphing lines
5. Ratios, rates, and proportions - word problems with ratios
6. Percentages - percent increase/decrease, tips, taxes
7. Interpreting data in tables and graphs - charts, data analysis
8. Statistics - mean, median, mode, standard deviation
9. Probability - likelihood, combinations, permutations
10. Quadratic equations - x², parabolas, factoring
11. Higher-order equations - polynomials degree 3+, sequences
12. Exponents and radicals - powers, roots, scientific notation
13. Functions - domain/range, composition, transformations
14. Geometry - area, volume, angles, triangles, circles
15. Trigonometry - sin, cos, tan, unit circle
16. Complex numbers - i, a+bi form, operations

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
            // Apply classification
            await db.update(items)
              .set({ subskill: result.domain })
              .where(eq(items.id, question.id));
            
            domainCounts[result.domain]++;
            
            return {
              type: 'classified',
              id: question.id,
              domain: result.domain,
              confidence: result.confidence
            };
            
          } else {
            return {
              type: 'low_confidence',
              id: question.id,
              suggested: result.domain,
              confidence: result.confidence
            };
          }
          
        } catch (error) {
          return {
            type: 'error',
            id: question.id,
            error: error.message
          };
        }
      });

      const results = await Promise.all(promises);
      
      results.forEach(result => {
        processed++;
        
        if (result.type === 'classified') {
          classified++;
          if (classified % 50 === 0) {
            console.log(`✅ [${processed}] ${result.id}: ${result.domain} (${Math.round(result.confidence * 100)}%)`);
          }
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.id}: ${result.error}`);
        } else {
          console.log(`⚠️ [${processed}] ${result.id}: Low confidence (${Math.round(result.confidence * 100)}%)`);
        }
      });

      // Progress updates
      if (processed % 150 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = untaggedQuestions.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- Progress [${processed}/${untaggedQuestions.length}] ---`);
        console.log(`Classified: ${classified} | Errors: ${errors} | Rate: ${rate.toFixed(1)}/sec | ETA: ${eta}min\n`);
      }

      // Small delay to manage rate limits
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const totalTime = (Date.now() - startTime) / 1000;

    console.log('\n=== CLASSIFICATION COMPLETE ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Successfully classified: ${classified}`);
    console.log(`Errors: ${errors}`);
    console.log(`Time: ${Math.round(totalTime)}s | Rate: ${(processed / totalTime).toFixed(1)}/sec`);
    console.log(`Success rate: ${Math.round((classified / processed) * 100)}%`);

    // Show domain distribution for classified questions
    console.log('\n📊 NEW CLASSIFICATIONS BY DOMAIN');
    console.log('==================================');
    Object.entries(domainCounts)
      .filter(([_, count]) => count > 0)
      .sort(([,a], [,b]) => b - a)
      .forEach(([domain, count]) => {
        console.log(`${domain}: +${count} questions`);
      });

    // Final status check
    const remainingUntagged = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (subskill IS NULL OR subskill = '')
    `);

    console.log(`\n🎯 REMAINING UNTAGGED: ${remainingUntagged.rows[0].count} questions`);
    
    if (remainingUntagged.rows[0].count > 0) {
      console.log('Run script again to process remaining questions.');
    } else {
      console.log('✅ All math questions now have domain classifications!');
    }

    // Save progress report
    const report = {
      type: 'question_classification',
      timestamp: new Date().toISOString(),
      processed,
      classified,
      errors,
      totalTime,
      avgRate: processed / totalTime,
      successRate: Math.round((classified / processed) * 100),
      domainCounts
    };

    const reportFile = path.join(process.cwd(), 'out', 'question-classification.json');
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    console.log(`\nReport saved: ${reportFile}`);

  } catch (error) {
    console.error('Error classifying untagged questions:', error);
  }
}

classifyUntaggedQuestions().catch(console.error);
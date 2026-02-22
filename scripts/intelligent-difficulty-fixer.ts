#!/usr/bin/env tsx

/**
 * Intelligent Difficulty Level Fixer using GPT-4 Turbo
 * Analyze question content to assign proper SAT score levels (500-800)
 */

import OpenAI from 'openai';

async function intelligentDifficultyFixer() {
  console.log('=== INTELLIGENT DIFFICULTY LEVEL FIXER ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql, or, lt, gt } = await import('drizzle-orm');

  try {
    // Get questions with invalid difficulty levels
    console.log('Loading questions with invalid difficulty levels...');
    
    const invalidQuestions = await db.select({
      id: items.id,
      stemHtml: items.stemHtml,
      choiceA: items.choiceA,
      choiceB: items.choiceB,
      choiceC: items.choiceC,
      choiceD: items.choiceD,
      levelTag: items.levelTag,
      subskill: items.subskill
    }).from(items)
      .where(and(
        eq(items.section, 'math'),
        or(
          lt(items.levelTag, 500),
          gt(items.levelTag, 800),
          eq(items.levelTag, null)
        )
      ))
      .limit(500); // Process in manageable batches

    console.log(`Found ${invalidQuestions.length} questions with invalid difficulty levels`);
    console.log('Using GPT-4 Turbo for intelligent content analysis\n');

    if (invalidQuestions.length === 0) {
      console.log('No questions with invalid difficulty levels found.');
      return;
    }

    let processed = 0;
    let corrected = 0;
    let errors = 0;

    // Track score distribution
    const scoreAssignments: Record<number, number> = {};

    // Process in smaller batches for accuracy
    const BATCH_SIZE = 4;

    for (let i = 0; i < invalidQuestions.length; i += BATCH_SIZE) {
      const batch = invalidQuestions.slice(i, i + BATCH_SIZE);
      
      const promises = batch.map(async (question) => {
        try {
          const prompt = `Analyze this SAT math question and assign the appropriate difficulty level.

Question: ${question.stemHtml}

A) ${question.choiceA}
B) ${question.choiceB}
C) ${question.choiceC}
D) ${question.choiceD}

Domain: ${question.subskill || 'Unknown'}
Current invalid level: ${question.levelTag}

SAT Math Score Guidelines:
500-520: Basic arithmetic, simple algebra, basic geometry
530-550: Multi-step linear equations, basic functions, simple ratios
560-580: Systems of equations, quadratics, intermediate geometry
590-610: Complex word problems, function analysis, data interpretation
620-640: Advanced algebra, trigonometry basics, complex geometry
650-670: Higher-order equations, advanced functions, complex data analysis
680-710: Advanced trigonometry, complex systems, challenging word problems
720-740: Very complex multi-step problems, advanced concepts
750-800: Extremely challenging problems requiring deep mathematical insight

Consider:
- Number of steps required
- Mathematical concepts involved
- Typical student difficulty level
- Computational complexity

Assign a specific SAT score (500-800) that matches the question difficulty.

JSON: {"sat_score": 620, "reasoning": "Brief explanation of difficulty level"}`;

          const response = await openai.chat.completions.create({
            model: "gpt-4-turbo", // Using GPT-4 Turbo for intelligent analysis
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
            max_tokens: 200
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (result.sat_score >= 500 && result.sat_score <= 800) {
            // Apply the new difficulty level
            await db.update(items)
              .set({ levelTag: result.sat_score })
              .where(eq(items.id, question.id));
            
            // Track assignments
            scoreAssignments[result.sat_score] = (scoreAssignments[result.sat_score] || 0) + 1;
            
            return {
              type: 'corrected',
              id: question.id,
              oldLevel: question.levelTag,
              newScore: result.sat_score,
              reasoning: result.reasoning
            };
            
          } else {
            return {
              type: 'invalid_score',
              id: question.id,
              suggestedScore: result.sat_score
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
        
        if (result.type === 'corrected') {
          corrected++;
          console.log(`✅ [${processed}] ${result.id}: Level ${result.oldLevel} → SAT ${result.newScore} (${result.reasoning.substring(0, 50)}...)`);
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.id}: ${result.error}`);
        } else {
          console.log(`⚠️ [${processed}] ${result.id}: Invalid score suggested: ${result.suggestedScore}`);
        }
      });

      // Progress update
      if (processed % 40 === 0) {
        console.log(`\n--- Progress [${processed}/${invalidQuestions.length}] ---`);
        console.log(`Corrected: ${corrected} | Errors: ${errors}\n`);
      }

      // Small delay for rate limiting
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    console.log('\n=== INTELLIGENT DIFFICULTY CORRECTION COMPLETE ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Successfully corrected: ${corrected}`);
    console.log(`Errors: ${errors}`);
    console.log(`Success rate: ${Math.round((corrected / processed) * 100)}%`);

    // Show score distribution
    console.log('\n📊 NEW SCORE ASSIGNMENTS');
    console.log('=========================');
    Object.entries(scoreAssignments)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .forEach(([score, count]) => {
        console.log(`SAT ${score}: ${count} questions`);
      });

    // Final verification
    const remainingInvalid = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'math' 
      AND (level_tag < 500 OR level_tag > 800 OR level_tag IS NULL)
    `);

    console.log(`\n🎯 REMAINING INVALID LEVELS: ${remainingInvalid.rows[0].count} questions`);
    
    if (remainingInvalid.rows[0].count > 0) {
      console.log('Run script again to process remaining questions.');
    } else {
      console.log('✅ All math questions now have valid SAT difficulty scores!');
    }

    // Show final distribution summary
    const finalDistribution = await db.execute(sql`
      SELECT 
        CASE 
          WHEN level_tag BETWEEN 500 AND 549 THEN '500-549'
          WHEN level_tag BETWEEN 550 AND 599 THEN '550-599'
          WHEN level_tag BETWEEN 600 AND 649 THEN '600-649'
          WHEN level_tag BETWEEN 650 AND 699 THEN '650-699'
          WHEN level_tag BETWEEN 700 AND 749 THEN '700-749'
          WHEN level_tag BETWEEN 750 AND 800 THEN '750-800'
        END as score_range,
        COUNT(*) as question_count
      FROM items 
      WHERE section = 'math' 
      AND level_tag BETWEEN 500 AND 800
      GROUP BY 
        CASE 
          WHEN level_tag BETWEEN 500 AND 549 THEN '500-549'
          WHEN level_tag BETWEEN 550 AND 599 THEN '550-599'
          WHEN level_tag BETWEEN 600 AND 649 THEN '600-649'
          WHEN level_tag BETWEEN 650 AND 699 THEN '650-699'
          WHEN level_tag BETWEEN 700 AND 749 THEN '700-749'
          WHEN level_tag BETWEEN 750 AND 800 THEN '750-800'
        END
      ORDER BY score_range
    `);

    console.log('\n📈 FINAL SAT SCORE RANGE DISTRIBUTION');
    console.log('======================================');
    finalDistribution.rows.forEach((row: any) => {
      console.log(`${row.score_range}: ${row.question_count} questions`);
    });

  } catch (error) {
    console.error('Error in intelligent difficulty fixing:', error);
  }
}

intelligentDifficultyFixer().catch(console.error);
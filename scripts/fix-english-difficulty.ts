#!/usr/bin/env tsx

/**
 * Fix invalid English difficulty levels using GPT-4o-mini
 */

import OpenAI from 'openai';

async function fixEnglishDifficulty() {
  console.log('=== FIXING ENGLISH DIFFICULTY LEVELS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql, or, lt, gt, isNull } = await import('drizzle-orm');

  try {
    // Get English questions with invalid difficulty levels
    console.log('Loading English questions with invalid difficulty levels...');
    
    const invalidQuestions = await db.select({
      id: items.id,
      stemHtml: items.stemHtml,
      passageHtml: items.passageHtml,
      choiceA: items.choiceA,
      choiceB: items.choiceB,
      choiceC: items.choiceC,
      choiceD: items.choiceD,
      levelTag: items.levelTag
    }).from(items)
      .where(
        sql`section = 'english' AND (level_tag < 500 OR level_tag > 800 OR level_tag IS NULL)`
      );

    console.log(`Found ${invalidQuestions.length} English questions with invalid difficulty levels`);
    console.log('Using GPT-4 for difficulty assessment\n');

    const startTime = Date.now();
    let processed = 0;
    let fixed = 0;
    let errors = 0;

    // Track difficulty distribution
    const difficultyRanges = {
      '500-549': 0, '550-599': 0, '600-649': 0, 
      '650-699': 0, '700-749': 0, '750-800': 0
    };

    // Process in batches
    const BATCH_SIZE = 3;

    for (let i = 0; i < invalidQuestions.length; i += BATCH_SIZE) {
      const batch = invalidQuestions.slice(i, i + BATCH_SIZE);
      
      const promises = batch.map(async (question) => {
        try {
          const questionText = question.passageHtml 
            ? `Passage: ${question.passageHtml.substring(0, 300)}...\n\nQuestion: ${question.stemHtml}`
            : `Question: ${question.stemHtml}`;

          const prompt = `Analyze this SAT English question and assign the most appropriate difficulty level.

${questionText}

A) ${question.choiceA}
B) ${question.choiceB}
C) ${question.choiceC}
D) ${question.choiceD}

Current level: ${question.levelTag || 'None'}

SAT Score Ranges:
- 500-549: Basic vocabulary, simple grammar, obvious main ideas
- 550-599: Common vocabulary, standard grammar rules, clear inferences
- 600-649: Moderate vocabulary, complex sentences, implied meanings
- 650-699: Advanced vocabulary, nuanced grammar, subtle analysis
- 700-749: Sophisticated vocabulary, complex analysis, multiple layers
- 750-800: Expert-level vocabulary, intricate reasoning, abstract concepts

Consider:
- Vocabulary complexity and context clues needed
- Grammar/writing concepts tested
- Reading comprehension depth required
- Inference and analysis skills needed

Respond with only a score between 500-800 and your confidence (0.8-1.0).
Format: SCORE:620 CONFIDENCE:0.9 REASONING:explanation`;

          const response = await openai.chat.completions.create({
            model: "gpt-4", // Using original GPT-4 for nuanced difficulty assessment
            messages: [{ role: "user", content: prompt }],
            temperature: 0.1,
            max_tokens: 150
          });

          const content = response.choices[0].message.content!;
          
          // Parse the structured response
          const scoreMatch = content.match(/SCORE:(\d+)/);
          const confidenceMatch = content.match(/CONFIDENCE:([\d.]+)/);
          const reasoningMatch = content.match(/REASONING:(.+)/);
          
          const result = {
            score: scoreMatch ? parseInt(scoreMatch[1]) : null,
            confidence: confidenceMatch ? parseFloat(confidenceMatch[1]) : 0,
            reasoning: reasoningMatch ? reasoningMatch[1].trim() : 'No reasoning provided'
          };
          
          if (result.score >= 500 && result.score <= 800 && result.confidence >= 0.8) {
            // Round to nearest 20 for SAT score consistency
            const roundedScore = Math.round(result.score / 20) * 20;
            
            await db.update(items)
              .set({ levelTag: roundedScore })
              .where(eq(items.id, question.id));
            
            // Track distribution
            if (roundedScore <= 549) difficultyRanges['500-549']++;
            else if (roundedScore <= 599) difficultyRanges['550-599']++;
            else if (roundedScore <= 649) difficultyRanges['600-649']++;
            else if (roundedScore <= 699) difficultyRanges['650-699']++;
            else if (roundedScore <= 749) difficultyRanges['700-749']++;
            else difficultyRanges['750-800']++;
            
            return {
              type: 'fixed',
              id: question.id,
              oldLevel: question.levelTag,
              newLevel: roundedScore,
              confidence: result.confidence,
              reasoning: result.reasoning
            };
            
          } else {
            return {
              type: 'low_confidence',
              id: question.id,
              suggested: result.score,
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
        
        if (result.type === 'fixed') {
          fixed++;
          if (fixed % 50 === 0) {
            console.log(`✅ [${processed}] ${result.id}: ${result.oldLevel} → ${result.newLevel} (${Math.round(result.confidence * 100)}%) - ${result.reasoning.substring(0, 40)}...`);
          }
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.id}: ${result.error}`);
        } else {
          console.log(`⚠️ [${processed}] ${result.id}: Low confidence (${Math.round(result.confidence * 100)}%)`);
        }
      });

      // Progress updates
      if (processed % 100 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = invalidQuestions.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- Progress [${processed}/${invalidQuestions.length}] ---`);
        console.log(`Fixed: ${fixed} | Errors: ${errors} | Rate: ${rate.toFixed(1)}/sec | ETA: ${eta}min\n`);
      }

      // Rate limiting delay
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    const totalTime = (Date.now() - startTime) / 1000;

    console.log('\n=== ENGLISH DIFFICULTY FIX COMPLETE ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Successfully fixed: ${fixed}`);
    console.log(`Errors: ${errors}`);
    console.log(`Time: ${Math.round(totalTime)}s | Rate: ${(processed / totalTime).toFixed(1)}/sec`);
    console.log(`Success rate: ${Math.round((fixed / processed) * 100)}%`);

    console.log('\n📊 ENGLISH DIFFICULTY DISTRIBUTION');
    console.log('==================================');
    Object.entries(difficultyRanges)
      .forEach(([range, count]) => {
        const percentage = Math.round((count / fixed) * 100);
        console.log(`${range}: ${count} questions (${percentage}%)`);
      });

    // Verify completion
    const remainingInvalid = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english' 
      AND (level_tag < 500 OR level_tag > 800 OR level_tag IS NULL)
    `);

    console.log(`\n🎯 REMAINING INVALID: ${remainingInvalid.rows[0].count} questions`);
    
    if (remainingInvalid.rows[0].count === 0) {
      console.log('✅ All English questions now have valid SAT difficulty levels!');
    }

  } catch (error) {
    console.error('Error fixing English difficulty levels:', error);
  }
}

fixEnglishDifficulty().catch(console.error);
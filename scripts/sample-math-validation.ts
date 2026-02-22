#!/usr/bin/env tsx

/**
 * Sample validation of 100 math questions to check answer accuracy
 */

import OpenAI from 'openai';

async function sampleMathValidation() {
  console.log('=== SAMPLE MATH VALIDATION - 100 QUESTIONS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql } = await import('drizzle-orm');

  try {
    // Get random sample of 100 math questions
    const sampleQuestions = await db.execute(sql`
      SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice, subskill
      FROM items 
      WHERE section = 'math' 
      AND correct_choice IS NOT NULL
      ORDER BY RANDOM()
      LIMIT 100
    `);

    console.log(`Validating ${sampleQuestions.rows.length} random math questions`);
    console.log('Using GPT-4o for mathematical verification\n');

    let processed = 0;
    let correct = 0;
    let incorrect = 0;
    let errors = 0;
    
    const incorrectAnswers = [];

    for (const row of sampleQuestions.rows) {
      try {
        processed++;
        
        const prompt = `Solve this SAT math problem step-by-step and determine the correct answer:

${row.stem_html}

A) ${row.choice_a}
B) ${row.choice_b}  
C) ${row.choice_c}
D) ${row.choice_d}

Current stored answer: ${row.correct_choice}
Domain: ${row.subskill || 'Unclassified'}

Solve this mathematically and determine if the stored answer is correct.

Respond with: CORRECT if stored answer is right, INCORRECT if wrong, followed by your reasoning.
Format: STATUS:CORRECT/INCORRECT REASON:your explanation`;

        const response = await openai.chat.completions.create({
          model: "gpt-4o", // Using GPT-4o for math reasoning
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1,
          max_tokens: 300
        });

        const content = response.choices[0].message.content!;
        const isCorrect = content.includes('STATUS:CORRECT');
        
        if (isCorrect) {
          correct++;
          console.log(`✅ [${processed}] ${row.id}: CORRECT (${row.correct_choice})`);
        } else {
          incorrect++;
          console.log(`❌ [${processed}] ${row.id}: INCORRECT (stored: ${row.correct_choice})`);
          console.log(`   Reasoning: ${content.substring(0, 100)}...`);
          
          incorrectAnswers.push({
            id: row.id,
            stored_answer: row.correct_choice,
            domain: row.subskill,
            reasoning: content
          });
        }

        // Progress updates
        if (processed % 25 === 0) {
          const accuracy = Math.round((correct / processed) * 100);
          console.log(`\n--- Progress: ${processed}/100 ---`);
          console.log(`Correct: ${correct} | Incorrect: ${incorrect} | Accuracy: ${accuracy}%\n`);
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
        
      } catch (error) {
        errors++;
        console.log(`❌ [${processed}] ${row.id}: ERROR - ${error.message}`);
      }
    }

    const finalAccuracy = Math.round((correct / processed) * 100);

    console.log('\n=== SAMPLE VALIDATION RESULTS ===');
    console.log(`Total questions validated: ${processed}`);
    console.log(`Correct answers: ${correct}`);
    console.log(`Incorrect answers: ${incorrect}`);
    console.log(`Errors: ${errors}`);
    console.log(`Answer accuracy: ${finalAccuracy}%`);

    if (incorrect > 0) {
      console.log('\n🚨 QUESTIONS WITH INCORRECT ANSWERS:');
      console.log('====================================');
      incorrectAnswers.forEach((q, i) => {
        console.log(`${i + 1}. ID: ${q.id} | Stored: ${q.stored_answer} | Domain: ${q.domain}`);
        console.log(`   Issue: ${q.reasoning.substring(0, 150)}...`);
        console.log('');
      });
    }

    // Assessment
    if (finalAccuracy >= 95) {
      console.log('✅ ASSESSMENT: Answer keys appear to be highly accurate');
    } else if (finalAccuracy >= 85) {
      console.log('⚠️ ASSESSMENT: Answer keys mostly accurate but some issues detected');
    } else {
      console.log('🚨 ASSESSMENT: Significant answer key problems detected - full validation recommended');
    }

    // Domain breakdown if issues found
    if (incorrect > 0) {
      const domainIssues = {};
      incorrectAnswers.forEach(q => {
        const domain = q.domain || 'Unclassified';
        domainIssues[domain] = (domainIssues[domain] || 0) + 1;
      });

      console.log('\n📊 ISSUES BY DOMAIN:');
      Object.entries(domainIssues)
        .sort(([,a], [,b]) => b - a)
        .forEach(([domain, count]) => {
          console.log(`${domain}: ${count} incorrect answers`);
        });
    }

  } catch (error) {
    console.error('Error in sample validation:', error);
  }
}

sampleMathValidation().catch(console.error);
#!/usr/bin/env tsx

/**
 * Fix baseline/diagnostic math questions
 * Extends the math correction system to cover assessment questions
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function fixBaselineMath() {
  console.log('=== BASELINE/DIAGNOSTIC MATH CORRECTION ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, not, like } = await import('drizzle-orm');

  let processed = 0;
  let corrected = 0;
  let confirmed = 0;
  
  try {
    // Get baseline/diagnostic math questions (non-daily-drop)
    console.log('Loading baseline/diagnostic math questions...');
    
    const baselineMathQuestions = await db.select().from(items)
      .where(and(
        eq(items.section, 'math'),
        not(like(items.id, 'dd_math_%')) // Exclude daily drop, get baseline/diagnostic
      ))
      .limit(200); // Start with manageable batch
    
    console.log(`Found ${baselineMathQuestions.length} baseline/diagnostic math questions`);
    console.log('Sample IDs:', baselineMathQuestions.slice(0, 5).map(q => q.id));
    
    if (baselineMathQuestions.length === 0) {
      console.log('No baseline/diagnostic math questions found with current criteria.');
      return;
    }
    
    console.log('\nStarting validation and correction process...\n');
    
    for (const question of baselineMathQuestions) {
      processed++;
      console.log(`[${processed}/${baselineMathQuestions.length}] ${question.id}...`);
      
      const prompt = `Validate this SAT math question for baseline/diagnostic assessment:

Question: ${question.stemHtml || question.stemTex}

Choices:
A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current answer: ${question.correctChoice}

Solve step-by-step and respond in JSON:
{"correct_answer": "A|B|C|D", "confidence": 0.95, "reasoning": "Brief mathematical explanation"}`;

      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          temperature: 0.1
        });

        const result = JSON.parse(response.choices[0].message.content!);
        
        if (result.correct_answer !== question.correctChoice && result.confidence >= 0.7) {
          // Apply correction to baseline/diagnostic question
          await db.update(items)
            .set({ correctChoice: result.correct_answer })
            .where(eq(items.id, question.id));
          
          corrected++;
          console.log(`   ✅ CORRECTED: ${question.correctChoice} → ${result.correct_answer} (${Math.round(result.confidence * 100)}%)`);
          console.log(`   📝 ${result.reasoning.substring(0, 80)}...`);
          
        } else if (result.correct_answer === question.correctChoice) {
          confirmed++;
          console.log(`   ✓ CONFIRMED: ${result.correct_answer} (${Math.round(result.confidence * 100)}%)`);
          
        } else {
          console.log(`   ⚠️ LOW CONFIDENCE: ${Math.round(result.confidence * 100)}%, skipping correction`);
        }
        
      } catch (error) {
        console.log(`   ❌ ERROR: ${error}`);
      }
      
      // Rate limiting for API
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Progress updates every 25 questions
      if (processed % 25 === 0) {
        console.log(`\n--- Progress Update ---`);
        console.log(`Processed: ${processed}`);
        console.log(`Corrected: ${corrected}`);
        console.log(`Confirmed: ${confirmed}`);
        console.log(`Correction Rate: ${Math.round((corrected / processed) * 100)}%\n`);
      }
    }
    
    console.log('\n=== BASELINE/DIAGNOSTIC MATH SUMMARY ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Corrections applied: ${corrected}`);
    console.log(`Answers confirmed: ${confirmed}`);
    console.log(`Overall correction rate: ${Math.round((corrected / processed) * 100)}%`);
    
    // Save detailed report
    const report = {
      type: 'baseline_diagnostic_math',
      timestamp: new Date().toISOString(),
      processed,
      corrected,
      confirmed,
      correctionRate: Math.round((corrected / processed) * 100),
      questions: baselineMathQuestions.length
    };
    
    const reportFile = path.join(process.cwd(), 'out', 'baseline-math-fixes.json');
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    console.log(`\nDetailed report saved to: ${reportFile}`);
    
    console.log('\n✅ Baseline/diagnostic math correction completed!');
    console.log('Students will now receive accurate scoring on assessment questions.');
    
  } catch (error) {
    console.error('Error fixing baseline math questions:', error);
  }
}

fixBaselineMath().catch(console.error);
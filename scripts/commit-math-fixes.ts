#!/usr/bin/env tsx

/**
 * Commit math answer corrections to database
 * Focus on daily drop questions first, then expand
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

async function commitMathFixes() {
  console.log('=== COMMITTING MATH ANSWER CORRECTIONS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, like } = await import('drizzle-orm');

  let processed = 0;
  let corrected = 0;
  let confirmed = 0;
  
  // Get daily drop math questions in batches
  const batchSize = 50;
  console.log(`Processing daily drop math questions in batches of ${batchSize}...`);
  
  try {
    let offset = 0;
    let hasMore = true;
    
    while (hasMore && processed < 200) { // Start with 200 questions max
      console.log(`\nBatch starting at offset ${offset}...`);
      
      const mathQuestions = await db.select().from(items)
        .where(and(
          eq(items.section, 'math'),
          like(items.id, 'dd_math_%')
        ))
        .limit(batchSize)
        .offset(offset);
      
      if (mathQuestions.length === 0) {
        hasMore = false;
        break;
      }
      
      for (const question of mathQuestions) {
        processed++;
        console.log(`[${processed}] ${question.id}...`);
        
        const prompt = `Validate this SAT math question:

Question: ${question.stemHtml || question.stemTex}

Choices:
A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current answer: ${question.correctChoice}

Solve and respond in JSON:
{"correct_answer": "A|B|C|D", "confidence": 0.95, "reasoning": "Brief explanation"}`;

        try {
          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (result.correct_answer !== question.correctChoice && result.confidence >= 0.7) {
            // Apply correction
            await db.update(items)
              .set({ correctChoice: result.correct_answer })
              .where(eq(items.id, question.id));
            
            corrected++;
            console.log(`   ✅ FIXED: ${question.correctChoice} → ${result.correct_answer} (${Math.round(result.confidence * 100)}%)`);
            
          } else if (result.correct_answer === question.correctChoice) {
            confirmed++;
            console.log(`   ✓ OK: ${result.correct_answer} (${Math.round(result.confidence * 100)}%)`);
            
          } else {
            console.log(`   ⚠️ Skip: Low confidence ${Math.round(result.confidence * 100)}%`);
          }
          
        } catch (error) {
          console.log(`   ❌ Error: ${error}`);
        }
        
        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      offset += batchSize;
      
      // Progress update
      console.log(`\nProgress: ${processed} processed, ${corrected} corrected, ${confirmed} confirmed`);
    }
    
    console.log('\n=== FINAL SUMMARY ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Corrections applied: ${corrected}`);
    console.log(`Answers confirmed: ${confirmed}`);
    console.log(`Correction rate: ${Math.round((corrected / processed) * 100)}%`);
    console.log(`Database updated successfully!`);
    
    // Save summary report
    const report = {
      timestamp: new Date().toISOString(),
      processed,
      corrected,
      confirmed,
      correctionRate: Math.round((corrected / processed) * 100)
    };
    
    const reportFile = path.join(process.cwd(), 'out', 'math-fixes-summary.json');
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    console.log(`Report saved to: ${reportFile}`);
    
  } catch (error) {
    console.error('Error committing fixes:', error);
  }
}

commitMathFixes().catch(console.error);
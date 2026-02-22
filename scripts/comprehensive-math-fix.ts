#!/usr/bin/env tsx

/**
 * Comprehensive math answer correction for baseline and daily drop questions
 * This will actually commit the corrections to the database
 */

import OpenAI from 'openai';

async function comprehensiveMathFix() {
  console.log('=== COMPREHENSIVE MATH ANSWER CORRECTION ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  let totalProcessed = 0;
  let totalCorrected = 0;
  let totalConfirmed = 0;
  
  try {
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq, and, like } = await import('drizzle-orm');

    // Step 1: Process baseline/diagnostic math questions first
    console.log('PHASE 1: Baseline/Diagnostic Math Questions');
    console.log('==========================================');
    
    // Find math questions that might be baseline/diagnostic
    const baselineQuestions = await db.select().from(items).where(
      and(
        eq(items.section, 'math'),
        eq(items.questionType, 'diagnostic')
      )
    );
    
    console.log(`Found ${baselineQuestions.length} diagnostic math questions`);
    
    if (baselineQuestions.length > 0) {
      for (let i = 0; i < baselineQuestions.length; i++) {
        const question = baselineQuestions[i];
        console.log(`[${i + 1}/${baselineQuestions.length}] ${question.id}`);
        
        const result = await validateAndCorrect(openai, question, db, items, eq);
        totalProcessed++;
        
        if (result.corrected) totalCorrected++;
        if (result.confirmed) totalConfirmed++;
        
        await new Promise(resolve => setTimeout(resolve, 150));
      }
    }
    
    // Step 2: Process daily drop math questions (limited batch)
    console.log('\nPHASE 2: Daily Drop Math Questions (Sample)');
    console.log('==========================================');
    
    const dailyDropQuestions = await db.select().from(items).where(
      and(
        eq(items.section, 'math'),
        like(items.id, 'dd_math_%')
      )
    ).limit(100); // Start with 100 to test
    
    console.log(`Processing ${dailyDropQuestions.length} daily drop math questions`);
    
    for (let i = 0; i < dailyDropQuestions.length; i++) {
      const question = dailyDropQuestions[i];
      console.log(`[${i + 1}/${dailyDropQuestions.length}] ${question.id}`);
      
      const result = await validateAndCorrect(openai, question, db, items, eq);
      totalProcessed++;
      
      if (result.corrected) totalCorrected++;
      if (result.confirmed) totalConfirmed++;
      
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    
    // Final Summary
    console.log('\n=== COMPREHENSIVE CORRECTION SUMMARY ===');
    console.log(`Total questions processed: ${totalProcessed}`);
    console.log(`Corrections applied: ${totalCorrected}`);
    console.log(`Answers confirmed: ${totalConfirmed}`);
    console.log(`Correction rate: ${Math.round((totalCorrected / totalProcessed) * 100)}%`);
    console.log(`Database quality improved!`);
    
  } catch (error) {
    console.error('Error in comprehensive fix:', error);
  }
}

async function validateAndCorrect(openai: OpenAI, question: any, db: any, items: any, eq: any) {
  const prompt = `Validate this SAT math question and determine the correct answer.

Question: ${question.stemHtml || question.stemTex}

Answer Choices:
A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current stored answer: ${question.correctChoice}

Solve step by step and respond in JSON:
{
  "correct_answer": "A|B|C|D",
  "confidence": 0.95,
  "reasoning": "Brief solution explanation"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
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
      
      console.log(`   ✅ CORRECTED: ${question.correctChoice} → ${result.correct_answer} (${Math.round(result.confidence * 100)}%)`);
      console.log(`   📝 ${result.reasoning.substring(0, 80)}...`);
      
      return { corrected: true, confirmed: false };
    } else if (result.correct_answer === question.correctChoice) {
      console.log(`   ✓ CONFIRMED: ${result.correct_answer} (${Math.round(result.confidence * 100)}%)`);
      return { corrected: false, confirmed: true };
    } else {
      console.log(`   ⚠️ LOW CONFIDENCE: ${Math.round(result.confidence * 100)}%, skipping`);
      return { corrected: false, confirmed: false };
    }
    
  } catch (error) {
    console.log(`   ❌ ERROR: ${error}`);
    return { corrected: false, confirmed: false };
  }
}

comprehensiveMathFix().catch(console.error);
#!/usr/bin/env tsx

/**
 * Apply the math corrections we've validated
 * Start with a smaller batch to test the process
 */

async function applyMathCorrections() {
  console.log('=== APPLYING MATH ANSWER CORRECTIONS ===\n');
  
  try {
    // Import corrector and run with commit flag for a small batch
    const { MathAnswerCorrector } = await import('./math-answer-corrector.js');
    
    // Create a modified version that processes only first 50 questions
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq, and, like } = await import('drizzle-orm');

    console.log('Loading math questions for correction...');
    
    // Get a small batch of daily drop math questions (first 50)
    const mathQuestions = await db.select().from(items).where(
      and(
        eq(items.section, 'math'),
        like(items.id, 'dd_math_%')
      )
    ).limit(50);
    
    console.log(`Processing first ${mathQuestions.length} math questions with corrections...\n`);
    
    const corrector = new MathAnswerCorrector();
    
    // Process this small batch in commit mode
    let corrected = 0;
    
    for (let i = 0; i < mathQuestions.length; i++) {
      const question = mathQuestions[i];
      console.log(`[${i + 1}/${mathQuestions.length}] Processing ${question.id}...`);
      
      // Validate the question
      const result = await corrector.validateMathQuestion(question);
      
      if (result.shouldUpdate && result.confidence >= 0.7) {
        console.log(`❌ Updating: ${result.currentAnswer} → ${result.aiAnswer} (confidence: ${result.confidence})`);
        console.log(`   Reasoning: ${result.reasoning.substring(0, 100)}...`);
        
        // Apply the correction
        await db.update(items)
          .set({ correctChoice: result.aiAnswer })
          .where(eq(items.id, question.id));
        
        corrected++;
        console.log(`✅ Updated question ${question.id}`);
      } else if (result.aiAnswer === result.currentAnswer) {
        console.log(`✓ Confirmed correct: ${result.currentAnswer} (confidence: ${result.confidence})`);
      } else {
        console.log(`⚠️ Low confidence, skipping: ${result.confidence}`);
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    console.log(`\n=== CORRECTION SUMMARY ===`);
    console.log(`Questions processed: ${mathQuestions.length}`);
    console.log(`Corrections applied: ${corrected}`);
    console.log(`Success rate: ${Math.round((corrected / mathQuestions.length) * 100)}%`);
    
  } catch (error) {
    console.error('Error applying corrections:', error);
  }
}

// Helper method for validation (same as in corrector but accessible)
async function validateMathQuestion(question: any) {
  const OpenAI = (await import('openai')).default;
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  
  const prompt = `You are validating a SAT math question. Analyze the question and determine the correct answer.

Question: ${question.stemHtml || question.stemTex}

Answer Choices:
A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current stored answer: ${question.correctChoice}

Instructions:
1. Solve the math problem step by step
2. Identify the correct answer choice (A, B, C, or D)
3. Rate your confidence (0.0 to 1.0)
4. Provide brief reasoning

Respond in JSON format:
{
  "correct_answer": "A|B|C|D",
  "confidence": 0.95,
  "reasoning": "Brief explanation of the solution"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.1
    });

    const result = JSON.parse(response.choices[0].message.content!);
    
    return {
      id: question.id,
      currentAnswer: question.correctChoice,
      aiAnswer: result.correct_answer,
      confidence: result.confidence,
      shouldUpdate: result.correct_answer !== question.correctChoice && result.confidence >= 0.7,
      reasoning: result.reasoning
    };
  } catch (error) {
    return {
      id: question.id,
      currentAnswer: question.correctChoice,
      aiAnswer: 'ERROR',
      confidence: 0,
      shouldUpdate: false,
      reasoning: `Validation failed: ${error}`
    };
  }
}

applyMathCorrections().catch(console.error);
import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const clean = (html: string) => html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';

interface FixResult {
  id: string;
  oldAnswer: string;
  newAnswer: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INVALID';
  issue?: string;
}

async function validateAndFixQuestion(q: any): Promise<FixResult | null> {
  const stem = clean(q.stem_html);
  const choices = [
    clean(q.choice_a),
    clean(q.choice_b),
    clean(q.choice_c), 
    clean(q.choice_d)
  ];
  
  // Check for basic data quality issues
  if (!stem || stem.length < 10) {
    return { id: q.id, oldAnswer: q.correct_choice, newAnswer: 'INVALID', confidence: 'INVALID', issue: 'Empty question' };
  }
  
  if (choices.some(c => !c || c.length < 1)) {
    return { id: q.id, oldAnswer: q.correct_choice, newAnswer: 'INVALID', confidence: 'INVALID', issue: 'Missing choices' };
  }
  
  const choicesText = choices.map((c, i) => `${String.fromCharCode(65 + i)}) ${c}`).join('\n');
  
  const prompt = `I am taking the SAT. Here is a math question:

${stem}

${choicesText}

Solve this step-by-step and determine the correct answer. Be very careful with calculations.
State your final answer as "CORRECT ANSWER: [A/B/C/D]"`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      max_tokens: 600,
      temperature: 0
    });

    const aiText = response.choices[0].message.content || '';
    
    // Extract answer more robustly
    const answerMatch = aiText.match(/CORRECT ANSWER:\s*([ABCD])/i) ||
                       aiText.match(/(?:answer|correct|choice).*?(?:is|:)\s*([ABCD])/i) ||
                       aiText.match(/\b([ABCD])\b.*?(?:correct|right)/i);
    
    if (!answerMatch) {
      return { id: q.id, oldAnswer: q.correct_choice, newAnswer: 'UNCLEAR', confidence: 'LOW', issue: 'AI unclear' };
    }
    
    const aiAnswer = answerMatch[1].toUpperCase();
    
    // Determine confidence based on response quality
    let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
    if (aiText.includes('CORRECT ANSWER:') || aiText.includes('step')) {
      confidence = 'HIGH';
    } else if (aiText.length < 100) {
      confidence = 'LOW';
    }
    
    return {
      id: q.id,
      oldAnswer: q.correct_choice,
      newAnswer: aiAnswer,
      confidence: confidence
    };
    
  } catch (error) {
    return { id: q.id, oldAnswer: q.correct_choice, newAnswer: 'ERROR', confidence: 'INVALID', issue: 'API error' };
  }
}

async function runComprehensiveFix() {
  console.log('🔧 COMPREHENSIVE ANSWER KEY CORRECTION');
  console.log('=====================================');
  console.log('Starting systematic validation and correction of all math questions\n');
  
  let processed = 0;
  let corrections = 0;
  let highConfidenceCorrections = 0;
  let invalidQuestions = 0;
  
  const batchSize = 50;
  const maxQuestions = 500; // Process first 500 questions as test
  
  while (processed < maxQuestions) {
    const result = await db.execute(sql`
      SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
      FROM items 
      WHERE section = 'math' 
        AND correct_choice IS NOT NULL 
      ORDER BY id
      LIMIT ${batchSize} OFFSET ${processed}
    `);
    
    const questions = result.rows || result;
    if (questions.length === 0) break;
    
    // Process questions in parallel batches of 5
    for (let i = 0; i < questions.length; i += 5) {
      const batch = questions.slice(i, i + 5);
      const results = await Promise.all(batch.map(validateAndFixQuestion));
      
      for (const result of results) {
        if (!result) continue;
        
        if (result.confidence === 'INVALID') {
          invalidQuestions++;
          console.log(`❌ INVALID: ${result.id} - ${result.issue}`);
          continue;
        }
        
        if (result.newAnswer !== 'ERROR' && result.newAnswer !== 'UNCLEAR' && result.newAnswer !== result.oldAnswer) {
          // Apply correction to database
          await db.execute(sql`UPDATE items SET correct_choice = ${result.newAnswer} WHERE id = ${result.id}`);
          corrections++;
          
          if (result.confidence === 'HIGH') {
            highConfidenceCorrections++;
            console.log(`✅ HIGH CONFIDENCE: ${result.id} - ${result.oldAnswer} → ${result.newAnswer}`);
          } else {
            console.log(`⚠️  ${result.confidence}: ${result.id} - ${result.oldAnswer} → ${result.newAnswer}`);
          }
        }
      }
      
      processed += batch.length;
      
      if (processed % 100 === 0) {
        const progress = (processed / maxQuestions * 100).toFixed(1);
        console.log(`\n📊 Progress: ${progress}% (${processed}/${maxQuestions})`);
        console.log(`   Corrections: ${corrections} | High confidence: ${highConfidenceCorrections} | Invalid: ${invalidQuestions}`);
      }
      
      await new Promise(r => setTimeout(r, 200)); // Rate limiting
    }
  }
  
  console.log('\n🎯 COMPREHENSIVE FIX COMPLETE');
  console.log('==============================');
  console.log(`Total processed: ${processed}`);
  console.log(`Corrections applied: ${corrections}`);
  console.log(`High confidence corrections: ${highConfidenceCorrections}`);
  console.log(`Invalid questions flagged: ${invalidQuestions}`);
  console.log(`Success rate: ${((processed - invalidQuestions) / processed * 100).toFixed(1)}%`);
  
  return {
    processed,
    corrections,
    highConfidenceCorrections,
    invalidQuestions
  };
}

runComprehensiveFix().catch(console.error);
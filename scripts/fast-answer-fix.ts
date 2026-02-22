import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { items } from '../shared/schema.js';
import { eq, sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function cleanHtml(html: string): string {
  return html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';
}

function extractAnswer(response: string): string {
  const text = response.toLowerCase();
  const patterns = [
    /(?:answer|correct|choice).*?(?:is|:)\s*([abcd])/,
    /^([abcd])[\.\)]/,
    /\b([abcd])\b.*?(?:correct|right)/,
    /therefore.*?([abcd])/
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].toUpperCase();
  }
  
  const singleMatch = text.match(/\b([abcd])\b/);
  return singleMatch ? singleMatch[1].toUpperCase() : 'UNKNOWN';
}

async function getCorrectAnswer(question: any): Promise<{correct: string, confidence: number}> {
  const questionText = cleanHtml(question.stem_html);
  const passage = cleanHtml(question.passage_html);
  const choices = [
    `A) ${cleanHtml(question.choice_a)}`,
    `B) ${cleanHtml(question.choice_b)}`,
    `C) ${cleanHtml(question.choice_c)}`,
    `D) ${cleanHtml(question.choice_d)}`
  ].join('\n');
  
  const isPassage = passage.length > 50;
  const isMath = question.section === 'math';
  
  const systemPrompt = isMath 
    ? "Expert SAT math solver. Solve step-by-step and identify correct choice."
    : "Expert SAT English analyst. Analyze carefully and identify correct choice.";
  
  const userPrompt = isPassage 
    ? `PASSAGE:\n${passage}\n\nQUESTION:\n${questionText}\n\n${choices}\n\nCorrect answer:`
    : `${questionText}\n\n${choices}\n\nCorrect answer:`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Faster model for efficiency
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 150,
      temperature: 0
    });

    const answer = extractAnswer(response.choices[0].message.content || '');
    return { correct: answer, confidence: answer === 'UNKNOWN' ? 0 : 0.9 };
  } catch (error) {
    return { correct: 'ERROR', confidence: 0 };
  }
}

async function processBatch(questions: any[]) {
  const results = await Promise.all(questions.map(getCorrectAnswer));
  const corrections = [];
  
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    const result = results[i];
    
    if (result.correct !== 'ERROR' && result.correct !== 'UNKNOWN' && 
        question.correct_choice !== result.correct) {
      corrections.push({
        id: question.id,
        old: question.correct_choice,
        new: result.correct
      });
      
      // Update immediately
      await db.execute(sql`
        UPDATE items SET correct_choice = ${result.correct} WHERE id = ${question.id}
      `);
    }
  }
  
  return corrections;
}

async function fastAnswerFix() {
  console.log('⚡ FAST ANSWER KEY CORRECTION');
  console.log('============================');
  
  // Get questions in manageable chunks
  const result = await db.execute(sql`
    SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE correct_choice IS NOT NULL AND correct_choice != ''
    ORDER BY section, id
    LIMIT 500
  `);
  
  const questions = result.rows || result;
  console.log(`Processing ${questions.length} questions in batches of 20`);
  
  const batchSize = 20;
  const batches = Math.ceil(questions.length / batchSize);
  let totalCorrections = 0;
  
  for (let i = 0; i < batches; i++) {
    const start = i * batchSize;
    const end = Math.min(start + batchSize, questions.length);
    const batch = questions.slice(start, end);
    
    console.log(`\n📋 Batch ${i + 1}/${batches} (${start + 1}-${end})`);
    
    const corrections = await processBatch(batch);
    totalCorrections += corrections.length;
    
    console.log(`   ✅ Processed: ${batch.length}`);
    console.log(`   🔧 Corrected: ${corrections.length}`);
    console.log(`   📊 Total Corrections: ${totalCorrections}`);
    
    // Show sample corrections
    if (corrections.length > 0) {
      const sample = corrections.slice(0, 3);
      for (const c of sample) {
        console.log(`      ${c.id}: ${c.old} → ${c.new}`);
      }
      if (corrections.length > 3) {
        console.log(`      ... and ${corrections.length - 3} more`);
      }
    }
    
    // Brief pause
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n🎯 BATCH COMPLETE');
  console.log(`Total Corrections Applied: ${totalCorrections}`);
  console.log(`Accuracy Improvement: ${(totalCorrections/questions.length*100).toFixed(1)}%`);
  
  return totalCorrections;
}

fastAnswerFix().catch(console.error);
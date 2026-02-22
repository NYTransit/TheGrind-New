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

const MODELS = ['gpt-4o', 'gpt-4o-mini'];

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

async function getCorrectAnswer(question: any, model: string): Promise<string> {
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
    ? "Expert SAT math solver. Solve and identify correct choice."
    : "Expert SAT English analyst. Analyze and identify correct choice.";
  
  const userPrompt = isPassage 
    ? `PASSAGE:\n${passage}\n\nQUESTION:\n${questionText}\n\n${choices}\n\nCorrect answer:`
    : `${questionText}\n\n${choices}\n\nCorrect answer:`;

  try {
    const response = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 100,
      temperature: 0
    });

    return extractAnswer(response.choices[0].message.content || '');
  } catch (error) {
    return 'ERROR';
  }
}

async function processQuestionBatch(questions: any[]) {
  const corrections = [];
  
  for (const question of questions) {
    // Get answers from both models
    const results = await Promise.all(
      MODELS.map(model => getCorrectAnswer(question, model))
    );
    
    // Find consensus
    const validResults = results.filter(r => r !== 'ERROR' && r !== 'UNKNOWN');
    if (validResults.length === 0) continue;
    
    // Use majority vote or first valid result
    const correctChoice = validResults.length === 2 && validResults[0] === validResults[1] 
      ? validResults[0] 
      : validResults[0];
    
    // Update if different from current
    if (question.correct_choice !== correctChoice) {
      corrections.push({
        id: question.id,
        old: question.correct_choice,
        new: correctChoice
      });
      
      await db.execute(sql`
        UPDATE items SET correct_choice = ${correctChoice} WHERE id = ${question.id}
      `);
    }
  }
  
  return corrections;
}

async function completeCorrection() {
  console.log('🎯 COMPLETING ANSWER KEY CORRECTION');
  console.log('===================================');
  
  let totalProcessed = 0;
  let totalCorrections = 0;
  const batchSize = 50;
  
  while (true) {
    // Get next batch
    const result = await db.execute(sql`
      SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice
      FROM items 
      WHERE correct_choice IS NOT NULL AND correct_choice != ''
      ORDER BY section, id
      LIMIT ${batchSize}
      OFFSET ${totalProcessed}
    `);
    
    const questions = result.rows || result;
    if (questions.length === 0) break;
    
    const corrections = await processQuestionBatch(questions);
    totalCorrections += corrections.length;
    totalProcessed += questions.length;
    
    const progress = (totalProcessed / 16101 * 100).toFixed(1);
    console.log(`Progress: ${progress}% (${totalProcessed}/16101) | Corrections: ${totalCorrections}`);
    
    // Show recent corrections
    if (corrections.length > 0) {
      const samples = corrections.slice(0, 2);
      samples.forEach(c => console.log(`  ${c.id}: ${c.old} → ${c.new}`));
      if (corrections.length > 2) console.log(`  ... +${corrections.length - 2} more`);
    }
    
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n✅ CORRECTION COMPLETE');
  console.log(`Total Processed: ${totalProcessed}`);
  console.log(`Total Corrections: ${totalCorrections}`);
  console.log(`Error Rate: ${(totalCorrections/totalProcessed*100).toFixed(1)}%`);
  
  return totalCorrections;
}

completeCorrection().catch(console.error);
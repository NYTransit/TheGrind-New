import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const clean = (html: string) => html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() || '';
const getAnswer = (text: string) => {
  const match = text.toLowerCase().match(/(?:answer|correct).*?([abcd])/);
  return match ? match[1].toUpperCase() : 'UNKNOWN';
};

async function fixAnswer(q: any): Promise<string> {
  const stem = clean(q.stem_html);
  const choices = `A) ${clean(q.choice_a)}\nB) ${clean(q.choice_b)}\nC) ${clean(q.choice_c)}\nD) ${clean(q.choice_d)}`;
  
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{
        role: "user",
        content: `${stem}\n\n${choices}\n\nCorrect answer:`
      }],
      max_tokens: 50,
      temperature: 0
    });
    return getAnswer(response.choices[0].message.content || '');
  } catch {
    return 'ERROR';
  }
}

async function processChunk(offset: number, limit: number) {
  console.log(`Processing chunk ${offset}-${offset + limit - 1}`);
  
  const result = await db.execute(sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE correct_choice IS NOT NULL 
    ORDER BY id
    LIMIT ${limit} OFFSET ${offset}
  `);
  
  const questions = result.rows || result;
  let corrections = 0;
  
  for (const q of questions) {
    const correct = await fixAnswer(q);
    if (correct !== 'ERROR' && correct !== 'UNKNOWN' && q.correct_choice !== correct) {
      await db.execute(sql`UPDATE items SET correct_choice = ${correct} WHERE id = ${q.id}`);
      corrections++;
    }
    await new Promise(r => setTimeout(r, 100)); // Rate limiting
  }
  
  return { processed: questions.length, corrections };
}

async function run() {
  console.log('Starting batch correction...');
  
  let totalProcessed = 0;
  let totalCorrections = 0;
  const chunkSize = 200;
  
  // Process in chunks of 200
  for (let offset = 0; offset < 16101; offset += chunkSize) {
    const { processed, corrections } = await processChunk(offset, chunkSize);
    totalProcessed += processed;
    totalCorrections += corrections;
    
    const progress = (totalProcessed / 16101 * 100).toFixed(1);
    console.log(`Progress: ${progress}% | Corrections: ${totalCorrections}`);
    
    if (processed === 0) break; // No more questions
  }
  
  console.log(`\nFinal: ${totalCorrections} corrections applied to ${totalProcessed} questions`);
}

run();
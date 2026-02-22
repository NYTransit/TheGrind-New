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

function clean(html: string): string {
  return html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';
}

function getAnswer(text: string): string {
  const t = text.toLowerCase();
  const match = t.match(/(?:answer|correct|choice).*?(?:is|:)\s*([abcd])/);
  if (match) return match[1].toUpperCase();
  const single = t.match(/\b([abcd])\b/);
  return single ? single[1].toUpperCase() : 'UNKNOWN';
}

async function fix(q: any): Promise<string> {
  const question = clean(q.stem_html);
  const passage = clean(q.passage_html);
  const choices = `A) ${clean(q.choice_a)}\nB) ${clean(q.choice_b)}\nC) ${clean(q.choice_c)}\nD) ${clean(q.choice_d)}`;
  
  const isPassage = passage.length > 50;
  const isMath = q.section === 'math';
  
  const prompt = isPassage 
    ? `PASSAGE:\n${passage}\n\nQUESTION:\n${question}\n\n${choices}\n\nCorrect answer:`
    : `${question}\n\n${choices}\n\nCorrect answer:`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { 
          role: "system", 
          content: isMath ? "Expert SAT math solver." : "Expert SAT English analyst."
        },
        { role: "user", content: prompt }
      ],
      max_tokens: 80,
      temperature: 0
    });
    return getAnswer(response.choices[0].message.content || '');
  } catch {
    return 'ERROR';
  }
}

async function run() {
  console.log('🚀 FINAL ANSWER CORRECTION');
  console.log('==========================');
  
  let processed = 0;
  let corrections = 0;
  
  while (processed < 16101) {
    const result = await db.execute(sql`
      SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice
      FROM items 
      WHERE correct_choice IS NOT NULL AND correct_choice != ''
      ORDER BY section, id
      LIMIT 100 OFFSET ${processed}
    `);
    
    const questions = result.rows || result;
    if (questions.length === 0) break;
    
    for (const q of questions) {
      const correct = await fix(q);
      if (correct !== 'ERROR' && correct !== 'UNKNOWN' && q.correct_choice !== correct) {
        await db.execute(sql`UPDATE items SET correct_choice = ${correct} WHERE id = ${q.id}`);
        corrections++;
      }
      processed++;
      
      if (processed % 500 === 0) {
        const pct = (processed / 16101 * 100).toFixed(1);
        console.log(`${pct}% complete (${processed}/16101) | ${corrections} corrections`);
      }
      
      await new Promise(r => setTimeout(r, 50));
    }
  }
  
  console.log(`\nCOMPLETE: ${corrections} corrections applied to ${processed} questions`);
  
  const dist = await db.execute(sql`
    SELECT correct_choice, COUNT(*) as count
    FROM items 
    WHERE correct_choice IS NOT NULL 
    GROUP BY correct_choice 
    ORDER BY correct_choice
  `);
  
  console.log('\nFinal distribution:');
  for (const row of dist.rows || dist) {
    console.log(`${row.correct_choice}: ${row.count}`);
  }
}

run().catch(console.error);
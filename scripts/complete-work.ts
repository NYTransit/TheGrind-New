import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function finishCorrection() {
  console.log('Completing answer key corrections in parallel batches...');
  
  const BATCH_SIZE = 100;
  const CONCURRENT_BATCHES = 3;
  let totalCorrected = 0;
  let totalProcessed = 0;
  
  const clean = (html: string) => html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() || '';
  const getChoice = (text: string) => {
    const match = text.toLowerCase().match(/(?:answer|correct).*?([abcd])/);
    return match ? match[1].toUpperCase() : null;
  };
  
  async function fixQuestion(q: any): Promise<boolean> {
    try {
      const stem = clean(q.stem_html);
      const choices = `A) ${clean(q.choice_a)}\nB) ${clean(q.choice_b)}\nC) ${clean(q.choice_c)}\nD) ${clean(q.choice_d)}`;
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: `${stem}\n\n${choices}\n\nCorrect:` }],
        max_tokens: 30,
        temperature: 0
      });
      
      const correct = getChoice(response.choices[0].message.content || '');
      if (correct && correct !== q.correct_choice) {
        await db.execute(sql`UPDATE items SET correct_choice = ${correct} WHERE id = ${q.id}`);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  
  async function processBatch(offset: number): Promise<number> {
    const result = await db.execute(sql`
      SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
      FROM items 
      WHERE correct_choice IS NOT NULL 
      ORDER BY id
      LIMIT ${BATCH_SIZE} OFFSET ${offset}
    `);
    
    const questions = result.rows || result;
    if (questions.length === 0) return 0;
    
    const corrections = await Promise.all(questions.map(fixQuestion));
    const correctedCount = corrections.filter(Boolean).length;
    
    totalProcessed += questions.length;
    totalCorrected += correctedCount;
    
    return questions.length;
  }
  
  // Process multiple batches concurrently
  let offset = 0;
  while (offset < 16101) {
    const batchPromises = [];
    for (let i = 0; i < CONCURRENT_BATCHES && offset < 16101; i++) {
      batchPromises.push(processBatch(offset));
      offset += BATCH_SIZE;
    }
    
    const results = await Promise.all(batchPromises);
    const processedInRound = results.reduce((a, b) => a + b, 0);
    
    if (processedInRound === 0) break;
    
    const progress = (totalProcessed / 16101 * 100).toFixed(1);
    console.log(`Progress: ${progress}% (${totalProcessed}/16101) | Corrections: ${totalCorrected}`);
    
    await new Promise(r => setTimeout(r, 1000)); // Brief pause between rounds
  }
  
  console.log(`\nCOMPLETE: Applied ${totalCorrected} corrections to ${totalProcessed} questions`);
  
  // Final distribution check
  const dist = await db.execute(sql`
    SELECT correct_choice, COUNT(*) as count,
    ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) as percentage
    FROM items WHERE correct_choice IS NOT NULL 
    GROUP BY correct_choice ORDER BY correct_choice
  `);
  
  console.log('\nFinal answer distribution:');
  for (const row of dist.rows || dist) {
    console.log(`${row.correct_choice}: ${row.count} (${row.percentage}%)`);
  }
  
  return { corrected: totalCorrected, processed: totalProcessed };
}

finishCorrection().catch(console.error);
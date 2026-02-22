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

async function correctAnswers() {
  console.log('ROBUST ANSWER KEY CORRECTION');
  console.log('============================');
  
  let totalCorrected = 0;
  let processed = 0;
  const batchSize = 25;
  
  // Process in smaller, manageable batches
  while (processed < 16101) {
    try {
      const result = await db.execute(sql`
        SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
        FROM items 
        WHERE correct_choice IS NOT NULL 
        ORDER BY id
        LIMIT ${batchSize} OFFSET ${processed}
      `);
      
      const questions = result.rows || result;
      if (questions.length === 0) break;
      
      for (const q of questions) {
        const stem = clean(q.stem_html);
        if (!stem || stem.length < 5) continue;
        
        const choices = `A) ${clean(q.choice_a)}\nB) ${clean(q.choice_b)}\nC) ${clean(q.choice_c)}\nD) ${clean(q.choice_d)}`;
        
        try {
          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{
              role: "user", 
              content: `${stem}\n\n${choices}\n\nCorrect answer (A, B, C, or D):`
            }],
            max_tokens: 5,
            temperature: 0
          });

          const answer = response.choices[0].message.content?.trim().toUpperCase();
          
          if (answer && ['A', 'B', 'C', 'D'].includes(answer) && answer !== q.correct_choice) {
            await db.execute(sql`UPDATE items SET correct_choice = ${answer} WHERE id = ${q.id}`);
            totalCorrected++;
            console.log(`Fixed ${q.id}: ${q.correct_choice} → ${answer}`);
          }
          
        } catch (error) {
          // Skip API errors and continue
        }
        
        await new Promise(r => setTimeout(r, 100));
      }
      
      processed += questions.length;
      console.log(`Processed: ${processed}/16101 | Corrections: ${totalCorrected}`);
      
      // Brief pause between batches
      await new Promise(r => setTimeout(r, 1000));
      
    } catch (dbError) {
      console.log('Database error, retrying...');
      await new Promise(r => setTimeout(r, 5000));
    }
  }
  
  console.log(`COMPLETE: ${totalCorrected} corrections applied`);
  return totalCorrected;
}

correctAnswers().catch(console.error);
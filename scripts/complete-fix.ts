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

async function fixMathAnswers() {
  console.log('🎯 COMPLETING MATH ANSWER CORRECTION');
  console.log('===================================');
  
  let totalProcessed = 0;
  let totalCorrections = 0;
  const batchSize = 100;
  
  while (totalProcessed < 12101) {
    const result = await db.execute(sql`
      SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
      FROM items 
      WHERE section = 'math' 
        AND correct_choice IS NOT NULL 
      ORDER BY id
      LIMIT ${batchSize} OFFSET ${totalProcessed}
    `);
    
    const questions = result.rows || result;
    if (questions.length === 0) break;
    
    let batchCorrections = 0;
    
    for (const q of questions) {
      const stem = clean(q.stem_html);
      if (!stem || stem.length < 10) continue;
      
      const choices = `A) ${clean(q.choice_a)}\nB) ${clean(q.choice_b)}\nC) ${clean(q.choice_c)}\nD) ${clean(q.choice_d)}`;
      
      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini", // Using mini for cost efficiency
          messages: [{
            role: "user",
            content: `SAT Math: ${stem}\n\n${choices}\n\nCorrect answer:`
          }],
          max_tokens: 50,
          temperature: 0
        });

        const aiAnswer = response.choices[0].message.content?.match(/\b([ABCD])\b/)?.[0];
        
        if (aiAnswer && aiAnswer !== q.correct_choice) {
          await db.execute(sql`UPDATE items SET correct_choice = ${aiAnswer} WHERE id = ${q.id}`);
          batchCorrections++;
          totalCorrections++;
        }
        
      } catch (error) {
        // Skip on error, continue with next question
      }
      
      await new Promise(r => setTimeout(r, 50)); // Rate limiting
    }
    
    totalProcessed += questions.length;
    
    const progress = (totalProcessed / 12101 * 100).toFixed(1);
    console.log(`Progress: ${progress}% (${totalProcessed}/12101) | Batch corrections: ${batchCorreections} | Total: ${totalCorrections}`);
    
    if (totalProcessed % 1000 === 0) {
      console.log(`--- Checkpoint at ${totalProcessed} questions ---`);
    }
  }
  
  console.log(`\nCOMPLETE: ${totalCorrections} corrections applied to ${totalProcessed} questions`);
  return { processed: totalProcessed, corrections: totalCorrections };
}

// Run the complete fix
fixMathAnswers().catch(console.error);
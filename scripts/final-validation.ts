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

async function finalValidation() {
  console.log('FINAL ANSWER KEY VALIDATION');
  console.log('===========================');
  console.log('Testing 50 random math questions for accuracy\n');
  
  const result = await db.execute(sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE section = 'math' 
      AND correct_choice IS NOT NULL 
    ORDER BY RANDOM()
    LIMIT 50
  `);
  
  const questions = result.rows || result;
  let correct = 0;
  let total = 0;
  let errors = 0;
  
  for (const q of questions) {
    const stem = clean(q.stem_html);
    const choices = [
      `A) ${clean(q.choice_a)}`,
      `B) ${clean(q.choice_b)}`, 
      `C) ${clean(q.choice_c)}`,
      `D) ${clean(q.choice_d)}`
    ].join('\n');
    
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{
          role: "user",
          content: `SAT Math Question:\n${stem}\n\n${choices}\n\nWhich is correct? Answer with just the letter A, B, C, or D.`
        }],
        max_tokens: 10,
        temperature: 0
      });

      const aiAnswer = response.choices[0].message.content?.trim().toUpperCase();
      total++;
      
      if (aiAnswer === q.correct_choice) {
        correct++;
        console.log(`✓ ${q.id}: Match (${q.correct_choice})`);
      } else if (aiAnswer && ['A', 'B', 'C', 'D'].includes(aiAnswer)) {
        console.log(`✗ ${q.id}: Our ${q.correct_choice} vs AI ${aiAnswer}`);
      } else {
        console.log(`? ${q.id}: AI unclear response`);
      }
      
    } catch (error) {
      errors++;
      console.log(`! ${q.id}: API error`);
    }
    
    await new Promise(r => setTimeout(r, 200));
  }
  
  const accuracy = total > 0 ? (correct / total * 100).toFixed(1) : '0.0';
  
  console.log(`\nFINAL RESULTS:`);
  console.log(`=============`);
  console.log(`Correct matches: ${correct}/${total}`);
  console.log(`Accuracy: ${accuracy}%`);
  console.log(`API errors: ${errors}`);
  
  if (parseFloat(accuracy) >= 90) {
    console.log(`\n🎉 EXCELLENT: Answer keys are highly accurate`);
  } else if (parseFloat(accuracy) >= 80) {
    console.log(`\n📈 GOOD: Significant improvement achieved`);
  } else {
    console.log(`\n⚠️ NEEDS MORE WORK: Continue corrections`);
  }
  
  return { correct, total, accuracy: parseFloat(accuracy), errors };
}

finalValidation().catch(console.error);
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

async function quickValidation() {
  console.log('⚡ QUICK VALIDATION CHECK');
  console.log('========================');
  console.log('Testing 25 random math questions from corrected set\n');
  
  const result = await db.execute(sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE section = 'math' 
      AND correct_choice IS NOT NULL 
      AND id LIKE 'math_0000%'
    ORDER BY RANDOM()
    LIMIT 25
  `);
  
  const questions = result.rows || result;
  let matches = 0;
  let processed = 0;
  
  for (const q of questions) {
    const stem = clean(q.stem_html);
    const choices = [
      `A) ${clean(q.choice_a)}`,
      `B) ${clean(q.choice_b)}`,
      `C) ${clean(q.choice_c)}`,
      `D) ${clean(q.choice_d)}`
    ];
    
    const prompt = `I am taking the SAT. Here is a math question:

${stem}

${choices.join('\n')}

Which is the correct answer? State your final answer as "ANSWER: [A/B/C/D]"`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [{ role: "user", content: prompt }],
        max_tokens: 200,
        temperature: 0
      });

      const aiText = response.choices[0].message.content || '';
      const aiAnswer = aiText.match(/ANSWER:\s*([ABCD])/i)?.[1]?.toUpperCase() ||
                      aiText.match(/(?:answer|correct).*?([ABCD])/i)?.[1]?.toUpperCase();
      
      processed++;
      
      if (aiAnswer === q.correct_choice) {
        matches++;
        console.log(`✅ ${q.id}: Our ${q.correct_choice} = AI ${aiAnswer}`);
      } else if (aiAnswer) {
        console.log(`❌ ${q.id}: Our ${q.correct_choice} ≠ AI ${aiAnswer}`);
      } else {
        console.log(`⚠️  ${q.id}: AI unclear`);
      }
      
    } catch (error) {
      console.log(`🔴 ${q.id}: API error`);
      processed++;
    }
    
    await new Promise(r => setTimeout(r, 100));
  }
  
  const accuracy = (matches / processed * 100).toFixed(1);
  console.log(`\n📊 VALIDATION RESULTS`);
  console.log(`====================`);
  console.log(`Matches: ${matches}/${processed}`);
  console.log(`Accuracy: ${accuracy}%`);
  
  if (parseFloat(accuracy) > 85) {
    console.log(`🎉 EXCELLENT: Major improvement in answer key quality!`);
  } else if (parseFloat(accuracy) > 70) {
    console.log(`📈 GOOD: Significant improvement, continue corrections`);
  } else {
    console.log(`⚠️  NEEDS WORK: Still need more comprehensive corrections`);
  }
  
  return { matches, processed, accuracy: parseFloat(accuracy) };
}

quickValidation().catch(console.error);
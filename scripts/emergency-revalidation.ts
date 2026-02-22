import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function clean(html: string): string {
  return html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';
}

async function examineQuestion(id: string) {
  console.log(`\n🔍 EXAMINING QUESTION: ${id}`);
  console.log('================================');
  
  const result = await db.execute(sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items WHERE id = ${id}
  `);
  
  const q = (result.rows || result)[0];
  if (!q) {
    console.log('Question not found');
    return;
  }
  
  const stem = clean(q.stem_html);
  const choices = [
    `A) ${clean(q.choice_a)}`,
    `B) ${clean(q.choice_b)}`,
    `C) ${clean(q.choice_c)}`,
    `D) ${clean(q.choice_d)}`
  ];
  
  console.log(`Question: ${stem}`);
  console.log(`Choices:`);
  choices.forEach(choice => console.log(`  ${choice}`));
  console.log(`Our stored answer: ${q.correct_choice}`);
  
  // Get AI analysis
  const prompt = `I am taking the SAT. Here is a math question:

${stem}

${choices.join('\n')}

Which is the correct answer? Please show your work step by step and clearly state the correct choice letter at the end.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      max_tokens: 500,
      temperature: 0
    });

    console.log(`\nAI Analysis:`);
    console.log(response.choices[0].message.content);
    
    const aiText = response.choices[0].message.content?.toLowerCase() || '';
    const aiAnswer = aiText.match(/(?:answer|correct|choice).*?([abcd])/)?.[1]?.toUpperCase() || 'UNCLEAR';
    
    console.log(`\nAI determined answer: ${aiAnswer}`);
    console.log(`Match with our answer: ${q.correct_choice === aiAnswer ? '✅ YES' : '❌ NO'}`);
    
  } catch (error) {
    console.log('Error getting AI analysis:', error);
  }
}

async function runAnalysis() {
  console.log('🚨 EMERGENCY REVALIDATION ANALYSIS');
  console.log('===================================');
  
  // Examine specific failed cases
  const failedCases = [
    'math_009553', // Inequality question
    'math_005945', // Slope calculation
    'math_010286', // Another inequality
    'math_011552', // Rectangle/diagonal
    'math_005256'  // Slope calculation
  ];
  
  for (const id of failedCases) {
    await examineQuestion(id);
    await new Promise(r => setTimeout(r, 1000));
  }
  
  console.log('\n🎯 ANALYSIS COMPLETE');
  console.log('This detailed analysis will help identify the root cause of validation failures.');
}

runAnalysis().catch(console.error);
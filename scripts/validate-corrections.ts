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

async function validateQuestion(question: any): Promise<boolean> {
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
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 100,
      temperature: 0
    });

    const aiAnswer = extractAnswer(response.choices[0].message.content || '');
    return aiAnswer === question.correct_choice;
  } catch (error) {
    return false; // Assume incorrect if we can't validate
  }
}

async function validateCorrections() {
  console.log('🔍 ANSWER KEY CORRECTION VALIDATION');
  console.log('===================================');
  
  // Test random sample of 50 questions
  const result = await db.execute(sql`
    SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice
    FROM items 
    WHERE correct_choice IS NOT NULL AND correct_choice != ''
    ORDER BY RANDOM()
    LIMIT 50
  `);
  
  const questions = result.rows || result;
  console.log(`Validating ${questions.length} random questions...`);
  
  let correct = 0;
  let total = 0;
  
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    const isCorrect = await validateQuestion(question);
    
    if (isCorrect) correct++;
    total++;
    
    const status = isCorrect ? '✅' : '❌';
    console.log(`${status} Question ${i + 1}/50 (${question.id}): ${question.correct_choice}`);
    
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  const accuracy = (correct / total * 100).toFixed(1);
  
  console.log('\n📊 VALIDATION RESULTS');
  console.log('=====================');
  console.log(`Validated Questions: ${total}`);
  console.log(`Correct Answers: ${correct}`);
  console.log(`Accuracy Rate: ${accuracy}%`);
  
  if (parseFloat(accuracy) >= 85) {
    console.log('🎯 EXCELLENT: Answer key corrections are highly accurate!');
  } else if (parseFloat(accuracy) >= 75) {
    console.log('🟡 GOOD: Answer keys are mostly accurate, some refinement needed');
  } else {
    console.log('🔴 NEEDS WORK: More corrections required');
  }
  
  return { total, correct, accuracy: parseFloat(accuracy) };
}

validateCorrections().catch(console.error);
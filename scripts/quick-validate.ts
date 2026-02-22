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
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
}

function extractAnswerChoice(response: string): { choice: string; confidence: number } {
  const text = response.toLowerCase();
  
  // Look for explicit answer patterns
  const patterns = [
    /(?:answer|correct|choice).*?(?:is|:)\s*([abcd])/,
    /^([abcd])[\.\)]/,
    /\b([abcd])\b.*?(?:correct|right)/,
    /(?:the|choose|select)\s+([abcd])/
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return { choice: match[1].toUpperCase(), confidence: 0.9 };
    }
  }
  
  // Look for any single letter A, B, C, or D
  const singleLetterMatch = text.match(/\b([abcd])\b/);
  if (singleLetterMatch) {
    return { choice: singleLetterMatch[1].toUpperCase(), confidence: 0.7 };
  }
  
  return { choice: 'UNKNOWN', confidence: 0.1 };
}

async function validateQuestion(question: any) {
  const questionText = cleanHtml(question.stem_html);
  const choiceA = cleanHtml(question.choice_a || '');
  const choiceB = cleanHtml(question.choice_b || '');
  const choiceC = cleanHtml(question.choice_c || '');
  const choiceD = cleanHtml(question.choice_d || '');
  
  const prompt = `You are taking the SAT math section. Here is a question:

${questionText}

A) ${choiceA}
B) ${choiceB}
C) ${choiceC}
D) ${choiceD}

Which is the correct answer? Respond with just the letter (A, B, C, or D) and brief reasoning.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: "You are an expert SAT test taker. Solve each math problem carefully and provide the correct answer choice."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 200,
      temperature: 0.1
    });

    const aiResponse = response.choices[0].message.content || '';
    const { choice: aiAnswer, confidence } = extractAnswerChoice(aiResponse);
    
    return {
      questionId: question.id,
      ourAnswer: question.correct_choice,
      aiAnswer,
      matches: question.correct_choice === aiAnswer,
      confidence,
      reasoning: aiResponse
    };
  } catch (error) {
    return {
      questionId: question.id,
      ourAnswer: question.correct_choice,
      aiAnswer: 'ERROR',
      matches: false,
      confidence: 0,
      reasoning: 'API Error'
    };
  }
}

async function quickValidate() {
  console.log('🔍 QUICK SAT ANSWER VALIDATION (100 questions)');
  console.log('===============================================');
  
  // Get 100 random math questions for quick validation
  const result = await db.execute(sql`
    SELECT id, stem_html, choice_a, choice_b, choice_c, choice_d, correct_choice, subskill
    FROM items 
    WHERE section = 'math' 
    AND correct_choice IS NOT NULL 
    AND correct_choice != ''
    ORDER BY RANDOM()
    LIMIT 100
  `);
  
  const questions = result.rows || result;
  console.log(`Testing ${questions.length} random math questions...\n`);
  
  const results = [];
  
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    console.log(`📝 Question ${i + 1}/100 (ID: ${question.id})`);
    
    const result = await validateQuestion(question);
    results.push(result);
    
    const status = result.matches ? '✅' : (result.aiAnswer === 'ERROR' ? '🔴' : '❌');
    console.log(`   ${status} Our: ${result.ourAnswer} | AI: ${result.aiAnswer} | Match: ${result.matches}`);
    
    // Small delay to avoid rate limiting
    if (i < questions.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
  
  // Analysis
  console.log('\n🎯 VALIDATION RESULTS');
  console.log('=====================');
  
  const totalQuestions = results.length;
  const matches = results.filter(r => r.matches).length;
  const mismatches = results.filter(r => !r.matches && r.aiAnswer !== 'ERROR').length;
  const errors = results.filter(r => r.aiAnswer === 'ERROR').length;
  const accuracyRate = matches / totalQuestions * 100;
  
  console.log(`Total Questions: ${totalQuestions}`);
  console.log(`✅ Correct Matches: ${matches} (${accuracyRate.toFixed(1)}%)`);
  console.log(`❌ Mismatches: ${mismatches} (${(mismatches/totalQuestions*100).toFixed(1)}%)`);
  console.log(`🔴 API Errors: ${errors} (${(errors/totalQuestions*100).toFixed(1)}%)`);
  
  // Answer distribution
  const ourDistribution = {
    A: results.filter(r => r.ourAnswer === 'A').length,
    B: results.filter(r => r.ourAnswer === 'B').length,
    C: results.filter(r => r.ourAnswer === 'C').length,
    D: results.filter(r => r.ourAnswer === 'D').length
  };
  
  const aiDistribution = {
    A: results.filter(r => r.aiAnswer === 'A').length,
    B: results.filter(r => r.aiAnswer === 'B').length,
    C: results.filter(r => r.aiAnswer === 'C').length,
    D: results.filter(r => r.aiAnswer === 'D').length
  };
  
  console.log('\n📊 ANSWER DISTRIBUTION');
  console.log('======================');
  console.log('Our Database:');
  console.log(`A: ${ourDistribution.A} (${(ourDistribution.A/totalQuestions*100).toFixed(1)}%)`);
  console.log(`B: ${ourDistribution.B} (${(ourDistribution.B/totalQuestions*100).toFixed(1)}%)`);
  console.log(`C: ${ourDistribution.C} (${(ourDistribution.C/totalQuestions*100).toFixed(1)}%)`);
  console.log(`D: ${ourDistribution.D} (${(ourDistribution.D/totalQuestions*100).toFixed(1)}%)`);
  
  console.log('\nAI Responses:');
  console.log(`A: ${aiDistribution.A} (${(aiDistribution.A/totalQuestions*100).toFixed(1)}%)`);
  console.log(`B: ${aiDistribution.B} (${(aiDistribution.B/totalQuestions*100).toFixed(1)}%)`);
  console.log(`C: ${aiDistribution.C} (${(aiDistribution.C/totalQuestions*100).toFixed(1)}%)`);
  console.log(`D: ${aiDistribution.D} (${(aiDistribution.D/totalQuestions*100).toFixed(1)}%)`);
  
  // Show sample mismatches
  const mismatchResults = results.filter(r => !r.matches && r.aiAnswer !== 'ERROR');
  if (mismatchResults.length > 0) {
    console.log('\n❌ SAMPLE MISMATCHES');
    console.log('===================');
    
    for (const result of mismatchResults.slice(0, 5)) {
      console.log(`\nQuestion ID: ${result.questionId}`);
      console.log(`Our Answer: ${result.ourAnswer} | AI Answer: ${result.aiAnswer}`);
      console.log(`AI Reasoning: ${result.reasoning?.substring(0, 150)}...`);
      console.log('---');
    }
  }
  
  // Assessment
  console.log('\n🏆 ASSESSMENT');
  console.log('=============');
  
  if (accuracyRate >= 95) {
    console.log('🟢 EXCELLENT: Answer keys are highly accurate');
  } else if (accuracyRate >= 90) {
    console.log('🟡 GOOD: Answer keys are mostly accurate with minor issues');
  } else if (accuracyRate >= 80) {
    console.log('🟠 FAIR: Answer keys have some accuracy issues');
  } else {
    console.log('🔴 POOR: Answer keys have significant accuracy problems');
  }
  
  console.log(`\nAccuracy Rate: ${accuracyRate.toFixed(1)}%`);
  console.log(`Expected Range: 85-95% (some variation normal due to AI interpretation)`);
}

quickValidate().catch(console.error);
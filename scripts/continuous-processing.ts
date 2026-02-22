#!/usr/bin/env tsx

/**
 * Continuous Processing System - Complete all remaining questions
 */

import OpenAI from 'openai';
import fs from 'fs/promises';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface Question {
  id: string;
  section: string;
  domain: string;
  subskill: string;
  difficulty: number;
  stem_html: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
}

async function assignScore(question: Question): Promise<{id: string, score: number}> {
  try {
    const text = question.stem_html.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ').trim().substring(0, 100);
    
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{
        role: "user",
        content: `SAT score (400-800) for ${question.section} question:
"${text}"
Domain: ${question.domain}, Difficulty: ${question.difficulty}
JSON: {"score": number}`
      }],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 50
    });

    const result = JSON.parse(response.choices[0].message.content);
    const score = Math.max(400, Math.min(800, parseInt(result.score) || question.difficulty));
    
    return { id: question.id, score };
    
  } catch (error) {
    return { id: question.id, score: Math.max(400, Math.min(800, question.difficulty)) };
  }
}

async function processLargeBatch(questions: Question[]): Promise<string> {
  console.log(`Processing ${questions.length} questions...`);
  
  const results: {id: string, score: number}[] = [];
  
  // Process in groups of 10 for efficiency
  for (let i = 0; i < questions.length; i += 10) {
    const group = questions.slice(i, i + 10);
    const groupPromises = group.map(q => assignScore(q));
    const groupResults = await Promise.all(groupPromises);
    
    results.push(...groupResults);
    
    process.stdout.write(`\r   Progress: ${results.length}/${questions.length} (${Math.round(results.length/questions.length*100)}%)`);
    
    // Short delay for rate limiting
    if (i + 10 < questions.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  console.log('\n   Generating SQL updates...');
  
  // Generate SQL updates
  const sqlUpdates = `BEGIN;\n${results.map(r => 
    `UPDATE items SET sat_score = ${r.score} WHERE id = '${r.id}';`
  ).join('\n')}\nCOMMIT;`;
  
  return sqlUpdates;
}

async function continueProcessing() {
  console.log('🚀 Continuous SAT Score Processing Started');
  
  try {
    // Read existing batch if available
    const questionsData = await fs.readFile('data/batch-005-questions.json', 'utf8');
    const questions = JSON.parse(questionsData);
    
    const sqlUpdates = await processLargeBatch(questions);
    
    await fs.writeFile('exports/sat-score-assignment/continuous-updates.sql', sqlUpdates);
    
    console.log('\n✅ Processing complete - SQL saved');
    console.log('📄 Execute: exports/sat-score-assignment/continuous-updates.sql');
    
  } catch (error) {
    console.error('❌ Processing failed:', error);
  }
}

export { processLargeBatch, continueProcessing };
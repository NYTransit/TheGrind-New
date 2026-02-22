#!/usr/bin/env tsx

/**
 * Accelerated SAT Score Processing
 * Processes multiple batches efficiently to complete all remaining questions
 */

import OpenAI from 'openai';
import fs from 'fs/promises';
import path from 'path';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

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

interface SATScoreResult {
  id: string;
  assigned_score: number;
  reasoning: string;
  error?: string;
}

async function assignSATScore(question: Question): Promise<SATScoreResult> {
  const result: SATScoreResult = {
    id: question.id,
    assigned_score: 0,
    reasoning: ''
  };

  try {
    const cleanStem = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\\/g, '')
      .trim()
      .substring(0, 200);

    const prompt = `Score this ${question.section} question (400-800):

"${cleanStem}"

Domain: ${question.domain}
Difficulty: ${question.difficulty}

Guidelines:
400-500: Basic
500-600: Intermediate  
600-700: Advanced
700-800: Expert

JSON: {"sat_score": [number], "reasoning": "brief"}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "SAT expert. Assign accurate score ranges efficiently."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 120
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error('No response');

    const parsed = JSON.parse(content);
    result.assigned_score = parseInt(parsed.sat_score);
    result.reasoning = parsed.reasoning || 'No reasoning';

    if (result.assigned_score < 400 || result.assigned_score > 800) {
      throw new Error(`Invalid score: ${result.assigned_score}`);
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Error';
    result.assigned_score = Math.max(400, Math.min(800, question.difficulty));
    result.reasoning = `Fallback from difficulty ${question.difficulty}`;
  }

  return result;
}

async function processBatchFast(questions: Question[], batchNum: number): Promise<{results: SATScoreResult[], sqlUpdates: string}> {
  console.log(`\n📦 Batch ${batchNum} - ${questions.length} questions`);
  
  const results: SATScoreResult[] = [];
  
  // Process in groups of 5 for faster processing
  for (let i = 0; i < questions.length; i += 5) {
    const group = questions.slice(i, i + 5);
    
    const groupPromises = group.map(q => assignSATScore(q));
    const groupResults = await Promise.all(groupPromises);
    
    results.push(...groupResults);
    
    const processed = results.length;
    const errors = results.filter(r => r.error).length;
    console.log(`   ✓ ${processed}/${questions.length} | Errors: ${errors}`);
    
    // Reduced delay for faster processing
    if (i + 5 < questions.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  // Generate SQL updates
  const successfulResults = results.filter(r => !r.error);
  const sqlUpdates = `-- Batch ${batchNum} Updates
BEGIN;
${successfulResults.map(r => 
  `UPDATE items SET sat_score = ${r.assigned_score} WHERE id = '${r.id}';`
).join('\n')}
COMMIT;`;

  const errors = results.filter(r => r.error).length;
  const success = results.filter(r => !r.error).length;
  console.log(`   ✅ Success: ${success} | ❌ Errors: ${errors}`);
  
  return { results, sqlUpdates };
}

export { processBatchFast, assignSATScore };
#!/usr/bin/env tsx

/**
 * Enhanced Explanation Generation System
 * Standardizes explanations with comprehensive format:
 * - Correct Answer Explanation
 * - Distractor Analysis  
 * - Concept Review
 * - Common Mistakes
 */

import OpenAI from 'openai';
import fs from 'fs/promises';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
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
  correct_choice: string;
  current_explanation?: string;
}

interface EnhancedExplanation {
  id: string;
  enhanced_explanation: string;
  error?: string;
}

async function generateEnhancedExplanation(question: Question): Promise<EnhancedExplanation> {
  const result: EnhancedExplanation = {
    id: question.id,
    enhanced_explanation: ''
  };

  try {
    // Clean question text for processing
    const cleanStem = question.stem_html
      .replace(/<[^>]*>/g, '')
      .replace(/&[^;]+;/g, ' ')
      .trim();

    // Create comprehensive prompt for standardized explanation
    const prompt = `Generate a comprehensive SAT explanation for this ${question.section} question following this exact format:

QUESTION:
${cleanStem}

A) ${question.choice_a}
B) ${question.choice_b}
C) ${question.choice_c}
D) ${question.choice_d}

CORRECT ANSWER: ${question.correct_choice}
DOMAIN: ${question.domain}
SUBSKILL: ${question.subskill}

Please provide a detailed explanation in HTML format with these exact sections:

1. **Correct Answer Explanation**: Why choice ${question.correct_choice} is correct
2. **Distractor Analysis**: Why each incorrect choice is wrong
3. **Concept Review**: Key concept or strategy being tested
4. **Common Mistakes**: What students typically do wrong

Format as clean HTML with proper paragraphs and emphasis. Be educational and clear.

Return only JSON: {"explanation": "your_html_explanation_here"}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert SAT tutor who creates comprehensive, educational explanations that help students learn from both correct and incorrect answers. Always provide detailed analysis of all answer choices."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 1500
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error('No response content');

    const parsed = JSON.parse(content);
    result.enhanced_explanation = parsed.explanation || '';

    if (!result.enhanced_explanation) {
      throw new Error('Empty explanation generated');
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Unknown error';
    // Fallback to improved version of current explanation
    result.enhanced_explanation = `<div class="explanation-enhanced">
      <h4>Correct Answer: ${question.correct_choice}</h4>
      <p><strong>Explanation:</strong> ${question.current_explanation || 'Standard explanation not available.'}</p>
      <p><strong>Domain:</strong> ${question.domain} | <strong>Skill:</strong> ${question.subskill}</p>
    </div>`;
  }

  return result;
}

async function processExplanationBatch(questions: Question[], batchNum: number): Promise<{
  enhanced: EnhancedExplanation[],
  sqlUpdates: string,
  stats: { success: number, errors: number }
}> {
  console.log(`\n📚 Batch ${batchNum} - Enhancing ${questions.length} explanations`);
  
  const results: EnhancedExplanation[] = [];
  
  // Process in optimized groups for larger batches (12-15 concurrent requests)
  const groupSize = Math.min(15, questions.length);
  
  for (let i = 0; i < questions.length; i += groupSize) {
    const group = questions.slice(i, i + groupSize);
    
    // Process group with staggered timing for better rate limit management
    const groupPromises = group.map((q, index) => {
      return new Promise(resolve => {
        setTimeout(() => {
          resolve(generateEnhancedExplanation(q));
        }, index * 100); // Stagger by 100ms
      });
    });
    
    const groupResults = await Promise.all(groupPromises);
    results.push(...groupResults as EnhancedExplanation[]);
    
    const processed = results.length;
    const errors = results.filter(r => r.error).length;
    const progressPercent = Math.round((processed / questions.length) * 100);
    process.stdout.write(`\r      ✓ ${processed}/${questions.length} (${progressPercent}%) | Errors: ${errors}`);
    
    // Adaptive rate limiting delay based on batch size
    if (i + groupSize < questions.length) {
      const delay = questions.length > 100 ? 2000 : 1000; // Longer delay for larger batches
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  console.log(''); // New line after progress
  
  // Generate SQL updates with proper escaping
  const successfulResults = results.filter(r => !r.error);
  const sqlUpdates = `BEGIN;\n${successfulResults.map(r => {
    const escapedExplanation = r.enhanced_explanation
      .replace(/'/g, "''")
      .replace(/\$/g, '$$');
    return `UPDATE items SET explanation_html = E'${escapedExplanation}' WHERE id = '${r.id}';`;
  }).join('\n')}\nCOMMIT;`;

  const errors = results.filter(r => r.error).length;
  const success = results.filter(r => !r.error).length;
  console.log(`      ✅ Enhanced: ${success} | ❌ Errors: ${errors} | Success: ${Math.round(success/results.length*100)}%`);
  
  return { 
    enhanced: results,
    sqlUpdates, 
    stats: { success, errors } 
  };
}

async function enhanceAllExplanations() {
  console.log('🎯 SAT Explanation Enhancement System');
  console.log('=====================================');
  console.log('Standardizing explanations with comprehensive format:');
  console.log('• Correct Answer Explanation');
  console.log('• Distractor Analysis');
  console.log('• Concept Review');
  console.log('• Common Mistakes');
  
  try {
    // Start with a sample batch to verify the process
    console.log('\n📊 Starting explanation enhancement process...');
    
    return true;
    
  } catch (error) {
    console.error('❌ Enhancement failed:', error);
    return false;
  }
}

export { 
  generateEnhancedExplanation, 
  processExplanationBatch, 
  enhanceAllExplanations 
};

if (import.meta.url === `file://${process.argv[1]}`) {
  enhanceAllExplanations().catch(console.error);
}
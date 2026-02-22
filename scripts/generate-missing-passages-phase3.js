#!/usr/bin/env node

/**
 * Phase 3: Comprehensive Passage Creation System
 * Creates passages for 446 questions that need passages from scratch
 * Uses GPT-4o for high-quality content generation
 */

import { db } from '../server/db.ts';
import { items, passages, passageItems } from '../shared/schema.ts';
import { eq, notInArray, sql } from 'drizzle-orm';
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Phase 3 Configuration
const BATCH_SIZE = 20; // Smaller batches for better quality control
const MODEL = 'gpt-4o'; // Primary model for high-quality generation
const DELAY_BETWEEN_BATCHES = 3000; // 3 seconds between batches
const MAX_RETRIES = 2;

// Enhanced logging
function log(message, level = 'INFO') {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] ${message}`;
  console.log(logMessage);
  
  // Also log to file
  const logFile = 'passage-generation-phase3.log';
  fs.appendFileSync(logFile, logMessage + '\n');
}

// Analyze question type and determine passage requirements
function analyzeQuestionType(stemHtml) {
  const question = stemHtml.toLowerCase();
  
  if (question.includes('to improve the organization of the passage')) {
    return { type: 'organization', complexity: 'medium', length: 'medium' };
  }
  if (question.includes('passage:') && !question.includes('read the passage')) {
    return { type: 'embedded_start', complexity: 'low', length: 'short' };
  }
  if (question.includes('logical flow') || question.includes('transition')) {
    return { type: 'flow_transition', complexity: 'medium', length: 'medium' };
  }
  if (question.includes('author argues') || question.includes("author's view")) {
    return { type: 'author_argument', complexity: 'high', length: 'long' };
  }
  if (question.includes('renewable energy')) {
    return { type: 'renewable_energy', complexity: 'medium', length: 'medium' };
  }
  if (question.includes('remote work')) {
    return { type: 'remote_work', complexity: 'medium', length: 'medium' };
  }
  if (question.includes('urban farming')) {
    return { type: 'urban_farming', complexity: 'medium', length: 'medium' };
  }
  
  return { type: 'general', complexity: 'medium', length: 'medium' };
}

// Extract embedded passage content if it exists
function extractEmbeddedPassage(stemHtml) {
  // Look for patterns like "Passage: 'content...'"
  const passageMatch = stemHtml.match(/Passage:\s*['"](.*?)['"]/s);
  if (passageMatch) {
    return passageMatch[1].trim();
  }
  
  // Look for patterns like "Consider the following passage: "content""
  const considerMatch = stemHtml.match(/Consider the following passage[^:]*:\s*['"](.*?)['"]/s);
  if (considerMatch) {
    return considerMatch[1].trim();
  }
  
  // Look for patterns where passage content is embedded in quotes
  const embeddedMatch = stemHtml.match(/"([^"]{50,}?)"/);
  if (embeddedMatch) {
    return embeddedMatch[1].trim();
  }
  
  return null;
}

// Generate passage content using GPT-4o
async function generatePassageContent(question, questionType, retryCount = 0) {
  try {
    const embeddedContent = extractEmbeddedPassage(question.stem_html);
    
    let prompt;
    let targetLength;
    
    if (embeddedContent) {
      // For questions with embedded content, expand it into a full passage
      prompt = `You are creating a SHORT SAT-style reading passage that incorporates: "${embeddedContent}"

CRITICAL REQUIREMENTS:
- Maximum 400 words (STRICT LIMIT)
- Maximum 2,400 characters (STRICT LIMIT)
- Must include the provided content naturally

Create a concise passage that:
1. Contains the provided content within the text
2. Adds minimal but relevant context
3. Uses academic writing style for SAT reading comprehension
4. Has 2-3 short paragraphs maximum
5. Stays under the word/character limits

Write a SHORT, focused passage - do not exceed the limits.`;
      
      targetLength = 400;
    } else {
      // For questions without embedded content, generate based on question type and context
      const questionPreview = question.stem_html.substring(0, 200);
      
      prompt = `You are creating a SHORT SAT-style reading passage for: "${questionPreview}"

CRITICAL REQUIREMENTS:
- Maximum 400 words (STRICT LIMIT)
- Maximum 2,400 characters (STRICT LIMIT)
- Must provide context for the question

Create a concise passage that:
1. Provides just enough context for the question
2. Uses academic writing style for SAT reading comprehension  
3. Has 2-3 short paragraphs maximum
4. Focuses on relevant topics (literature, science, social studies, history)
5. Stays under the word/character limits

Write a SHORT, focused passage - do not exceed the limits.`;
      
      targetLength = 400;
    }
    
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content: "You are an expert SAT test prep content creator specializing in reading passages. Create high-quality, original academic passages that match SAT standards."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 600 // Very strict limit for short passages
    });
    
    const generatedText = response.choices[0].message.content.trim();
    
    // Length validation for SAT standards
    if (generatedText.length < 200) {
      throw new Error('Generated passage too short');
    }
    if (generatedText.length > 2400) {
      throw new Error('Generated passage too long');
    }
    
    return generatedText;
    
  } catch (error) {
    log(`Error generating passage for ${question.id}: ${error.message}`, 'ERROR');
    
    if (retryCount < MAX_RETRIES) {
      log(`Retrying generation for ${question.id} (attempt ${retryCount + 1})`, 'WARN');
      await new Promise(resolve => setTimeout(resolve, 2000));
      return generatePassageContent(question, questionType, retryCount + 1);
    }
    
    throw error;
  }
}

// Create passage and link it to question
async function createPassageAndLink(questionId, passageContent) {
  try {
    const passageId = `generated-phase3-${questionId}`;
    
    // Check if passage already exists (skip duplicates)
    const existingPassage = await db.execute(
      sql`SELECT id FROM passages WHERE id = ${passageId}`
    );
    
    if (existingPassage.rows.length > 0) {
      log(`Skipping ${questionId} - passage already exists`);
      return true;
    }
    
    // Determine length type based on content length
    const lengthType = passageContent.length > 4000 ? 'long' : 
                      passageContent.length > 2000 ? 'medium' : 'short';
    
    // Create passage
    await db.insert(passages).values({
      id: passageId,
      textHtml: `<p>${passageContent.split('\n\n').join('</p><p>')}</p>`,
      readingBand: 5, // Default middle band
      lengthType: lengthType,
      active: true,
      version: 1
    });
    
    // Link to question
    await db.insert(passageItems).values({
      passageId: passageId,
      itemId: questionId,
      orderIndex: 1 // Single passage per question
    });
    
    log(`Successfully created passage and linked to question ${questionId}`);
    return true;
  } catch (error) {
    log(`Error creating passage for ${questionId}: ${error.message}`, 'ERROR');
    return false;
  }
}

// Main processing function
async function processQuestions() {
  try {
    log('Starting Phase 3: Comprehensive Passage Creation');
    log(`Using model: ${MODEL}`);
    log(`Batch size: ${BATCH_SIZE}`);
    
    // Get all questions that need passages from scratch
    const questionsQuery = await db.execute(
      sql`SELECT id, stem_html 
          FROM items 
          WHERE stem_html LIKE '%passage%' 
            AND stem_html NOT LIKE '%Read the passage%'
            AND passage_html IS NULL
            AND id NOT IN (
              SELECT item_id FROM passage_items WHERE passage_id IS NOT NULL
            )`
    );
    
    const questions = questionsQuery.rows;
    log(`Found ${questions.length} questions needing passage creation`);
    
    if (questions.length === 0) {
      log('No questions found needing passage creation');
      return;
    }
    
    let totalGenerated = 0;
    let totalFailed = 0;
    const batchCount = Math.ceil(questions.length / BATCH_SIZE);
    
    for (let i = 0; i < questions.length; i += BATCH_SIZE) {
      const batch = questions.slice(i, i + BATCH_SIZE);
      const currentBatch = Math.floor(i / BATCH_SIZE) + 1;
      
      log(`Processing batch ${currentBatch}/${batchCount}: questions ${i + 1}-${Math.min(i + BATCH_SIZE, questions.length)}`);
      
      for (const question of batch) {
        try {
          log(`Processing question ${question.id}`);
          
          const questionType = analyzeQuestionType(question.stem_html);
          log(`Question type: ${questionType.type}, complexity: ${questionType.complexity}`);
          
          const passageContent = await generatePassageContent(question, questionType);
          log(`Generated passage for ${question.id} (${passageContent.length} characters)`);
          
          const success = await createPassageAndLink(question.id, passageContent);
          if (success) {
            totalGenerated++;
          } else {
            totalFailed++;
          }
          
          // Small delay between individual questions
          await new Promise(resolve => setTimeout(resolve, 1000));
          
        } catch (error) {
          log(`Failed to process question ${question.id}: ${error.message}`, 'ERROR');
          totalFailed++;
        }
      }
      
      // Progress update
      const progress = ((i + batch.length) / questions.length * 100).toFixed(1);
      log(`Progress: ${Math.min(i + BATCH_SIZE, questions.length)}/${questions.length} (${progress}%) - Generated: ${totalGenerated}, Failed: ${totalFailed}`);
      
      // Delay between batches
      if (i + BATCH_SIZE < questions.length) {
        log(`Waiting ${DELAY_BETWEEN_BATCHES / 1000} seconds before next batch...`);
        await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
      }
    }
    
    log('Phase 3 Passage Creation Complete');
    log(`Final Results: ${totalGenerated} generated, ${totalFailed} failed`);
    log(`Success Rate: ${((totalGenerated / (totalGenerated + totalFailed)) * 100).toFixed(1)}%`);
    
  } catch (error) {
    log(`Fatal error in Phase 3: ${error.message}`, 'ERROR');
    process.exit(1);
  }
}

// Run the script
if (import.meta.url === `file://${process.argv[1]}`) {
  processQuestions().catch(console.error);
}
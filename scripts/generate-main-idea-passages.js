#!/usr/bin/env node

/**
 * Specialized Generator for Main Idea Passages
 * Creates 90-150 word passages specifically for Main Idea questions
 * Targets Information and Ideas domain questions
 */

import { db } from '../server/db.ts';
import { items, passages, passageItems } from '../shared/schema.ts';
import { eq, sql, and, inArray } from 'drizzle-orm';
import fs from 'fs';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

class MainIdeaPassageGenerator {
  constructor() {
    this.processedCount = 0;
    this.successCount = 0;
    this.failureCount = 0;
    this.logFile = `main-idea-passages-${Date.now()}.log`;
  }

  log(message, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level}] ${message}`;
    console.log(logMessage);
    fs.appendFileSync(`logs/${this.logFile}`, logMessage + '\n');
  }

  /**
   * Identify Main Idea questions by stem patterns
   */
  isMainIdeaQuestion(stemHtml) {
    const stem = stemHtml.toLowerCase();
    const mainIdeaPatterns = [
      /central idea/,
      /primary purpose/,
      /best summary/,
      /main idea/,
      /main point/,
      /overall purpose/,
      /passage.*primarily about/,
      /author.*main argument/,
      /captures.*purpose/
    ];
    
    return mainIdeaPatterns.some(pattern => pattern.test(stem));
  }

  /**
   * Extract topic and context from question choices
   */
  extractQuestionContext(question) {
    const choices = [
      question.choice_a || '',
      question.choice_b || '',
      question.choice_c || '',
      question.choice_d || ''
    ].join(' ');

    // Extract key themes and topics from the choices
    const topics = [];
    
    // Common SAT topics based on choice patterns
    if (choices.includes('environment') || choices.includes('climate') || choices.includes('sustainability')) {
      topics.push('environmental science');
    }
    if (choices.includes('technology') || choices.includes('digital') || choices.includes('innovation')) {
      topics.push('technology and innovation');
    }
    if (choices.includes('education') || choices.includes('learning') || choices.includes('student')) {
      topics.push('education and learning');
    }
    if (choices.includes('health') || choices.includes('medicine') || choices.includes('research')) {
      topics.push('health and medical research');
    }
    if (choices.includes('social') || choices.includes('community') || choices.includes('society')) {
      topics.push('social issues');
    }
    if (choices.includes('economic') || choices.includes('business') || choices.includes('industry')) {
      topics.push('economics and business');
    }
    if (choices.includes('art') || choices.includes('culture') || choices.includes('creative')) {
      topics.push('arts and culture');
    }

    return topics.length > 0 ? topics[0] : 'general academic topic';
  }

  /**
   * Generate Main Idea passage using GPT-4o
   */
  async generateMainIdeaPassage(question, context) {
    const correctAnswer = question[`choice_${question.correct_choice.toLowerCase()}`] || '';
    
    const prompt = `Create a focused academic passage for an SAT Main Idea question. The passage must support the correct answer: "${correctAnswer}"

CRITICAL LENGTH REQUIREMENT: Write EXACTLY 130-145 words. Count carefully and stop at 145 words maximum.

STRICT REQUIREMENTS:
- LENGTH: 130-145 words (absolutely critical - count each word)
- STRUCTURE: Single paragraph only  
- READING LEVEL: Grade 10-12 (sophisticated vocabulary, complex sentences)
- CONTENT: Must clearly support the main idea in the correct answer choice
- TOPIC: ${context}

The passage should:
1. Present a clear central theme that aligns with: "${correctAnswer}"
2. Include 3-4 supporting details that reinforce this main idea
3. Use academic vocabulary appropriate for SAT level
4. Flow logically from introduction to supporting evidence
5. Make the main idea evident but not explicitly stated

Create a passage that makes "${correctAnswer}" the obvious main idea while ensuring other answer choices could be plausible but incorrect (too narrow, too broad, or opposite).

Write only the passage text, no introduction or explanation:`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are an expert SAT passage writer. Create academic passages that are exactly 90-150 words, single paragraph, and clearly support specific main ideas. Always count words carefully and stay within the limit."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 300
      });

      const passageText = response.choices[0].message.content.trim();
      
      // Validate word count
      const wordCount = passageText.split(/\s+/).filter(word => word.length > 0).length;
      
      if (wordCount < 90 || wordCount > 150) {
        this.log(`Generated passage for ${question.id} has ${wordCount} words (outside 90-150 range)`, 'WARN');
        return null;
      }

      return passageText;
    } catch (error) {
      this.log(`GPT-4o generation error for ${question.id}: ${error.message}`, 'ERROR');
      return null;
    }
  }

  /**
   * Process Main Idea questions and generate passages
   */
  async generatePassages() {
    try {
      this.log('Starting Main Idea passage generation');
      
      // Find Main Idea questions that need passages
      const questionsQuery = await db.execute(
        sql`SELECT i.id, i.stem_html, i.choice_a, i.choice_b, i.choice_c, i.choice_d, 
                   i.correct_choice
            FROM items i
            WHERE i.domain = 'Information and Ideas'
              AND (i.stem_html ILIKE '%central%' 
                   OR i.stem_html ILIKE '%primary purpose%'
                   OR i.stem_html ILIKE '%best summary%'
                   OR i.stem_html ILIKE '%main idea%'
                   OR i.stem_html ILIKE '%main point%'
                   OR i.stem_html ILIKE '%overall purpose%'
                   OR i.stem_html ILIKE '%captures%purpose%'
                   OR i.stem_html ILIKE '%author.*purpose%')
              AND i.passage_html IS NULL
              AND i.id NOT IN (SELECT item_id FROM passage_items WHERE passage_id IS NOT NULL)
            LIMIT 25`
      );

      const questions = questionsQuery.rows.filter(q => this.isMainIdeaQuestion(q.stem_html));
      this.log(`Found ${questions.length} Main Idea questions needing passages`);

      if (questions.length === 0) {
        this.log('No Main Idea questions found that need passages');
        return;
      }

      // Process each question
      for (const question of questions) {
        this.log(`Processing question ${question.id}`);
        this.processedCount++;

        const context = this.extractQuestionContext(question);
        this.log(`Extracted context: ${context}`);

        const passageText = await this.generateMainIdeaPassage(question, context);
        
        if (!passageText) {
          this.log(`Failed to generate passage for ${question.id}`, 'ERROR');
          this.failureCount++;
          continue;
        }

        const wordCount = passageText.split(/\s+/).filter(word => word.length > 0).length;
        this.log(`Generated ${wordCount}-word passage for ${question.id}`);

        // Create passage record
        const passageId = `main-idea-${question.id}`;
        
        try {
          // Insert passage
          await db.insert(passages).values({
            id: passageId,
            lengthType: 'short', // Required field for Main Idea passages (90-150 words)
            textHtml: `<p>${passageText}</p>`,
            title: `Main Idea Passage for ${question.id}`,
            source: 'Generated for Main Idea question',
            isGenerated: true
          });

          // Link passage to question
          await db.insert(passageItems).values({
            passageId,
            itemId: question.id,
            orderIndex: 1 // Single question per passage for Main Idea
          });

          this.log(`Successfully created passage ${passageId} (${wordCount} words)`);
          this.successCount++;

        } catch (dbError) {
          this.log(`Database error for ${question.id}: ${dbError.message}`, 'ERROR');
          this.failureCount++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      // Final summary
      this.log('Main Idea passage generation complete');
      this.log(`Total Processed: ${this.processedCount}`);
      this.log(`Successful: ${this.successCount}`);
      this.log(`Failed: ${this.failureCount}`);
      this.log(`Success Rate: ${((this.successCount / this.processedCount) * 100).toFixed(1)}%`);

    } catch (error) {
      this.log(`Fatal error in passage generation: ${error.message}`, 'ERROR');
      throw error;
    }
  }
}

// Run the passage generator
if (import.meta.url === `file://${process.argv[1]}`) {
  const generator = new MainIdeaPassageGenerator();
  generator.generatePassages().catch(console.error);
}
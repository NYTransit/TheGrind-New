#!/usr/bin/env node

/**
 * Enhanced Main Idea Question Generator V2
 * Addresses QC validation feedback to improve pass rates
 * Focus: Stem pattern matching and choice categorization
 */

import { db } from '../server/db.ts';
import { items, passages, passageItems } from '../shared/schema.ts';
import { eq, sql, and } from 'drizzle-orm';
import fs from 'fs';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

class EnhancedMainIdeaGenerator {
  constructor() {
    this.processedCount = 0;
    this.successCount = 0;
    this.failureCount = 0;
    this.logFile = `enhanced-main-idea-${Date.now()}.log`;
  }

  log(message, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level}] ${message}`;
    console.log(logMessage);
    fs.appendFileSync(`logs/${this.logFile}`, logMessage + '\n');
  }

  /**
   * Generate enhanced Main Idea question with QC-compliant stem and choices
   */
  async generateEnhancedQuestion(questionId, passageText) {
    const prompt = `Create an SAT Main Idea question that meets strict QC validation requirements.

PASSAGE (${passageText.split(/\s+/).length} words):
"${passageText}"

QC REQUIREMENTS - CRITICAL FOR VALIDATION:

1. STEM TYPE: Must use EXACT phrasing from these approved patterns:
   - "Which choice best identifies the central idea of the passage?"
   - "What is the primary purpose of the passage?"
   - "Which choice best summarizes the passage?"
   - "The central idea of the passage is that..."

2. CHOICE CATEGORIZATION: Must include all 4 types:
   - CORRECT: Accurately captures the main idea
   - OPPOSITE: Contradicts or reverses the main theme
   - TOO NARROW: Focuses on just one supporting detail
   - TOO BROAD: Too general or includes ideas not in passage

3. VALIDATION REQUIREMENTS:
   - Must be able to cite 3+ sentences supporting the correct answer
   - Choices must be clearly distinguishable by category
   - Stem must match "central idea," "primary purpose," or "best summary"

Generate a complete question with:

{
  "stem": "Exact stem text using approved pattern",
  "choices": {
    "A": "Choice text",
    "B": "Choice text", 
    "C": "Choice text",
    "D": "Choice text"
  },
  "correct_answer": "A|B|C|D",
  "choice_categories": {
    "correct": "A|B|C|D",
    "opposite": "A|B|C|D", 
    "too_narrow": "A|B|C|D",
    "too_broad": "A|B|C|D"
  },
  "supporting_sentences": ["sentence 1", "sentence 2", "sentence 3"],
  "explanation": "Why the correct answer captures the central idea"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are an expert SAT question writer specializing in Main Idea questions. Create questions that pass strict QC validation by following exact stem patterns and choice categorization requirements. Always respond with valid JSON."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 800
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      this.log(`GPT-4o question generation error: ${error.message}`, 'ERROR');
      return null;
    }
  }

  /**
   * Validate that generated question meets QC requirements
   */
  validateQuestion(questionData) {
    const approvedStems = [
      /central idea/i,
      /primary purpose/i,
      /best summari/i
    ];

    // Check stem pattern
    const stemValid = approvedStems.some(pattern => pattern.test(questionData.stem));
    if (!stemValid) {
      this.log('Generated stem does not match approved patterns', 'WARN');
      return false;
    }

    // Check choice categories
    const requiredCategories = ['correct', 'opposite', 'too_narrow', 'too_broad'];
    const hasAllCategories = requiredCategories.every(cat => 
      questionData.choice_categories && questionData.choice_categories[cat]
    );

    if (!hasAllCategories) {
      this.log('Generated question missing required choice categories', 'WARN');
      return false;
    }

    // Check supporting sentences
    if (!questionData.supporting_sentences || questionData.supporting_sentences.length < 3) {
      this.log('Generated question has insufficient supporting sentences', 'WARN');
      return false;
    }

    return true;
  }

  /**
   * Get Main Idea questions that failed QC validation
   */
  async getFailedQuestions() {
    const query = await db.execute(
      sql`SELECT i.id, i.stem_html, i.choice_a, i.choice_b, i.choice_c, i.choice_d, 
                 i.correct_choice, p.text_html, p.id as passage_id
          FROM items i
          JOIN passage_items pi ON i.id = pi.item_id  
          JOIN passages p ON pi.passage_id = p.id
          WHERE i.domain = 'Information and Ideas'
            AND (i.stem_html ILIKE '%central%' 
                 OR i.stem_html ILIKE '%primary purpose%'
                 OR i.stem_html ILIKE '%best summary%'
                 OR i.stem_html ILIKE '%main idea%')
            AND i.id NOT IN (
              'english_000214', 'english_000337', 'english_000342', 'english_000392',
              'english_000654', 'english_001098', 'english_001530', 'english_001589',
              'english_001709', 'english_001710', 'english_001846', 'english_001852',
              'english_002012', 'english_002093', 'english_002124'
            )
          ORDER BY i.id
          LIMIT 20`
    );

    return query.rows;
  }

  /**
   * Update question with enhanced version
   */
  async updateQuestion(questionId, enhancedData) {
    try {
      await db.update(items)
        .set({
          stemHtml: enhancedData.stem,
          choiceA: enhancedData.choices.A,
          choiceB: enhancedData.choices.B,
          choiceC: enhancedData.choices.C,
          choiceD: enhancedData.choices.D,
          correctChoice: enhancedData.correct_answer,
          explanationHtml: enhancedData.explanation
        })
        .where(eq(items.id, questionId));

      return true;
    } catch (error) {
      this.log(`Database update error for ${questionId}: ${error.message}`, 'ERROR');
      return false;
    }
  }

  /**
   * Process and enhance Main Idea questions
   */
  async enhanceQuestions() {
    try {
      this.log('Starting Main Idea Question Enhancement');
      
      const questions = await this.getFailedQuestions();
      this.log(`Found ${questions.length} Main Idea questions for enhancement`);

      if (questions.length === 0) {
        this.log('No questions found for enhancement');
        return;
      }

      // Process each question
      for (const question of questions) {
        this.log(`Enhancing question ${question.id}`);
        this.processedCount++;

        // Clean passage text
        const passageText = question.text_html
          ? question.text_html.replace(/<[^>]*>/g, ' ').trim()
          : 'No passage available';

        // Generate enhanced question
        const enhancedData = await this.generateEnhancedQuestion(question.id, passageText);
        
        if (!enhancedData) {
          this.log(`Failed to generate enhanced question for ${question.id}`, 'ERROR');
          this.failureCount++;
          continue;
        }

        // Validate generated question
        if (!this.validateQuestion(enhancedData)) {
          this.log(`Generated question for ${question.id} failed validation`, 'ERROR');
          this.failureCount++;
          continue;
        }

        // Update database
        const updateSuccess = await this.updateQuestion(question.id, enhancedData);
        
        if (updateSuccess) {
          this.log(`Successfully enhanced question ${question.id}`);
          this.log(`  New stem: ${enhancedData.stem.substring(0, 80)}...`);
          this.log(`  Choice categories: ${JSON.stringify(enhancedData.choice_categories)}`);
          this.log(`  Supporting sentences: ${enhancedData.supporting_sentences.length} identified`);
          this.successCount++;
        } else {
          this.failureCount++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      // Final summary
      this.log('Main Idea Question Enhancement Complete');
      this.log(`Total Processed: ${this.processedCount}`);
      this.log(`Successfully Enhanced: ${this.successCount}`);
      this.log(`Failed: ${this.failureCount}`);
      this.log(`Success Rate: ${((this.successCount / this.processedCount) * 100).toFixed(1)}%`);

    } catch (error) {
      this.log(`Fatal error in question enhancement: ${error.message}`, 'ERROR');
      throw error;
    }
  }
}

// Run the enhancement
if (import.meta.url === `file://${process.argv[1]}`) {
  const generator = new EnhancedMainIdeaGenerator();
  generator.enhanceQuestions().catch(console.error);
}
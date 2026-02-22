#!/usr/bin/env node

/**
 * QC Validator for English Main Idea Questions
 * Validates passages and questions against Main Idea domain specifications
 * Uses GPT-4o for comprehensive validation
 */

import { db } from '../server/db.ts';
import { items, passages, passageItems } from '../shared/schema.ts';
import { eq, sql, and } from 'drizzle-orm';
import fs from 'fs';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

class MainIdeaQCValidator {
  constructor() {
    this.validatedCount = 0;
    this.passedCount = 0;
    this.failedCount = 0;
    this.logFile = `main-idea-qc-${Date.now()}.log`;
  }

  log(message, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level}] ${message}`;
    console.log(logMessage);
    fs.appendFileSync(`logs/${this.logFile}`, logMessage + '\n');
  }

  /**
   * Extract word count from passage text
   */
  getWordCount(text) {
    // Remove HTML tags and count words
    const cleanText = text.replace(/<[^>]*>/g, ' ').trim();
    return cleanText.split(/\s+/).filter(word => word.length > 0).length;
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
      /passage is primarily about/,
      /author's main argument/
    ];
    
    return mainIdeaPatterns.some(pattern => pattern.test(stem));
  }

  /**
   * Validate Main Idea question and passage using GPT-4o
   */
  async validateWithGPT4o(question, passage) {
    const wordCount = this.getWordCount(passage.textHtml);
    
    const prompt = `You are an expert SAT test validator. Analyze this Main Idea question and passage against these specifications:

MAIN IDEA DOMAIN REQUIREMENTS:
- Passage length: 90-150 words, single paragraph
- Reading level: Grade 10-12
- Stem types: "Central idea," "primary purpose," "best summary"
- Choices: 4 options (1 correct, 1 opposite, 1 too narrow, 1 too broad)
- Must be able to cite at least 3 supporting sentences from passage

PASSAGE (${wordCount} words):
"${passage.textHtml.replace(/<[^>]*>/g, ' ').trim()}"

QUESTION:
"${question.stem_html ? question.stem_html.replace(/<[^>]*>/g, ' ').trim() : 'N/A'}"

CHOICES:
A) ${question.choice_a || 'N/A'}
B) ${question.choice_b || 'N/A'}  
C) ${question.choice_c || 'N/A'}
D) ${question.choice_d || 'N/A'}

CORRECT ANSWER: ${question.correct_choice || 'N/A'}

Validate this question against Main Idea requirements and respond with JSON:
{
  "isMainIdeaQuestion": true/false,
  "passageLength": {
    "wordCount": number,
    "meetsRequirement": true/false,
    "feedback": "explanation"
  },
  "passageStructure": {
    "isSingleParagraph": true/false,
    "feedback": "explanation"
  },
  "readingLevel": {
    "estimatedGrade": "X-Y",
    "appropriate": true/false,
    "feedback": "explanation"  
  },
  "stemValidation": {
    "matchesMainIdeaType": true/false,
    "stemType": "central idea/primary purpose/best summary/other",
    "feedback": "explanation"
  },
  "choiceValidation": {
    "hasCorrectAnswer": true/false,
    "hasOpposite": true/false,
    "hasTooNarrow": true/false,
    "hasTooBroad": true/false,
    "feedback": "explanation of each choice type"
  },
  "supportingSentences": {
    "canCiteThree": true/false,
    "sentences": ["sentence 1", "sentence 2", "sentence 3"],
    "feedback": "explanation"
  },
  "overallScore": {
    "passes": true/false,
    "score": "X/6",
    "summary": "brief summary of validation results"
  }
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert SAT question validator. Provide detailed, accurate validation against the specified criteria. Always respond with valid JSON."
          },
          {
            role: "user", 
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      this.log(`GPT-4o validation error: ${error.message}`, 'ERROR');
      return null;
    }
  }

  /**
   * Process and validate Main Idea questions
   */
  async runQC() {
    try {
      this.log('Starting Main Idea QC Validation');
      
      // Get all questions that might be Main Idea questions from Information and Ideas domain
      const questionsQuery = await db.execute(
        sql`SELECT i.id, i.stem_html, i.choice_a, i.choice_b, i.choice_c, i.choice_d, 
                   i.correct_choice, p.text_html, p.id as passage_id
            FROM items i
            JOIN passage_items pi ON i.id = pi.item_id  
            JOIN passages p ON pi.passage_id = p.id
            WHERE i.domain = 'Information and Ideas'
              AND (i.stem_html ILIKE '%central%' 
                   OR i.stem_html ILIKE '%primary purpose%'
                   OR i.stem_html ILIKE '%best summary%'
                   OR i.stem_html ILIKE '%main idea%'
                   OR i.stem_html ILIKE '%main point%'
                   OR i.stem_html ILIKE '%overall purpose%'
                   OR i.stem_html ILIKE '%captures%purpose%'
                   OR i.stem_html ILIKE '%author.*purpose%')
            LIMIT 30`
      );

      const questions = questionsQuery.rows;
      this.log(`Found ${questions.length} potential Main Idea questions for QC validation`);

      if (questions.length === 0) {
        this.log('No Main Idea questions found for validation');
        return;
      }

      // Process each question
      for (const question of questions) {
        this.log(`Validating question ${question.id}`);
        
        if (!this.isMainIdeaQuestion(question.stem_html)) {
          this.log(`Question ${question.id} is not a Main Idea question - skipping`);
          continue;
        }

        const passage = {
          id: question.passage_id,
          textHtml: question.text_html || '<p>No passage text available</p>'
        };

        const validation = await this.validateWithGPT4o(question, passage);
        
        if (!validation) {
          this.log(`Failed to validate question ${question.id}`, 'ERROR');
          this.failedCount++;
          continue;
        }

        // Log detailed results
        this.log(`Question ${question.id} validation results:`);
        this.log(`  Overall Score: ${validation.overallScore?.score} - ${validation.overallScore?.passes ? 'PASS' : 'FAIL'}`);
        this.log(`  Word Count: ${validation.passageLength?.wordCount} (${validation.passageLength?.meetsRequirement ? 'PASS' : 'FAIL'})`);
        this.log(`  Single Paragraph: ${validation.passageStructure?.isSingleParagraph ? 'PASS' : 'FAIL'}`);
        this.log(`  Reading Level: ${validation.readingLevel?.estimatedGrade} (${validation.readingLevel?.appropriate ? 'PASS' : 'FAIL'})`);
        this.log(`  Stem Type: ${validation.stemValidation?.stemType} (${validation.stemValidation?.matchesMainIdeaType ? 'PASS' : 'FAIL'})`);
        this.log(`  Choice Validation: ${validation.choiceValidation?.hasCorrectAnswer && validation.choiceValidation?.hasOpposite ? 'PASS' : 'FAIL'}`);
        this.log(`  Supporting Sentences: ${validation.supportingSentences?.canCiteThree ? 'PASS' : 'FAIL'}`);
        this.log(`  Summary: ${validation.overallScore?.summary}`);
        
        this.validatedCount++;
        if (validation.overallScore?.passes) {
          this.passedCount++;
        } else {
          this.failedCount++;
        }

        // Small delay between validations
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      // Final summary
      this.log('Main Idea QC Validation Complete');
      this.log(`Total Validated: ${this.validatedCount}`);
      this.log(`Passed: ${this.passedCount}`);
      this.log(`Failed: ${this.failedCount}`);
      this.log(`Pass Rate: ${((this.passedCount / this.validatedCount) * 100).toFixed(1)}%`);

    } catch (error) {
      this.log(`Fatal error in QC validation: ${error.message}`, 'ERROR');
      throw error;
    }
  }
}

// Run the QC validation
if (import.meta.url === `file://${process.argv[1]}`) {
  const validator = new MainIdeaQCValidator();
  validator.runQC().catch(console.error);
}
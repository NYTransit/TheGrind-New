#!/usr/bin/env node

/**
 * Phase 2: Smart Content Generation System
 * Generates appropriate passages for questions with content mismatches
 */

import { db } from '../server/db.ts';
import { items, passages, passageItems } from '../shared/schema.ts';
import { eq, sql, and } from 'drizzle-orm';
import fs from 'fs';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

class PassageGenerationService {
  constructor() {
    this.generatedCount = 0;
    this.failedCount = 0;
    this.batchSize = 25; // Smaller batches for API calls
    this.logFile = `passage-generation-${Date.now()}.log`;
  }

  log(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(logMessage);
    fs.appendFileSync(`logs/${this.logFile}`, logMessage + '\n');
  }

  /**
   * Extract quoted content and context from question stem
   */
  extractQuestionContent(stemHtml) {
    // Extract quoted content
    const quotedMatches = stemHtml.match(/"([^"]{20,})"/g);
    const quotes = quotedMatches ? quotedMatches.map(match => match.slice(1, -1)) : [];
    
    // Extract vocabulary words being defined
    const vocabPatterns = [
      /meaning of ['"`](\w+)['"`]/i,
      /word ['"`](\w+)['"`] most nearly means/i,
      /['"`](\w+)['"`] most nearly means/i
    ];

    let vocabularyWord = null;
    for (const pattern of vocabPatterns) {
      const match = stemHtml.match(pattern);
      if (match) {
        vocabularyWord = match[1];
        break;
      }
    }

    // Determine question type and context
    let questionType = 'general';
    let contextClues = [];

    if (vocabularyWord) {
      questionType = 'vocabulary';
      contextClues = this.inferContextFromQuestion(stemHtml, vocabularyWord);
    } else if (quotes.length > 0) {
      questionType = 'reading_comprehension';
      contextClues = this.inferContextFromQuotes(quotes);
    }

    return {
      quotes,
      vocabularyWord,
      questionType,
      contextClues
    };
  }

  /**
   * Infer context from vocabulary question
   */
  inferContextFromQuestion(stemHtml, vocabularyWord) {
    const contexts = [];
    
    // Look for context clues in the question
    const contextPatterns = [
      { pattern: /stock market|financial|investment|trading/i, context: 'finance' },
      { pattern: /climate|environment|weather|global warming/i, context: 'environment' },
      { pattern: /technology|digital|innovation|scientific/i, context: 'technology' },
      { pattern: /literature|author|novel|poetry/i, context: 'literature' },
      { pattern: /history|historical|ancient|civilization/i, context: 'history' },
      { pattern: /biology|medical|health|scientific/i, context: 'science' },
      { pattern: /art|artistic|creative|cultural/i, context: 'arts' },
      { pattern: /social|society|community|political/i, context: 'social' }
    ];

    for (const { pattern, context } of contextPatterns) {
      if (pattern.test(stemHtml)) {
        contexts.push(context);
      }
    }

    return contexts.length > 0 ? contexts : ['general'];
  }

  /**
   * Infer context from quoted content
   */
  inferContextFromQuotes(quotes) {
    const contexts = new Set();
    
    for (const quote of quotes) {
      const lowerQuote = quote.toLowerCase();
      
      if (lowerQuote.includes('stock') || lowerQuote.includes('market') || lowerQuote.includes('financial')) {
        contexts.add('finance');
      } else if (lowerQuote.includes('climate') || lowerQuote.includes('environment')) {
        contexts.add('environment');
      } else if (lowerQuote.includes('technology') || lowerQuote.includes('innovation')) {
        contexts.add('technology');
      } else if (lowerQuote.includes('art') || lowerQuote.includes('creative')) {
        contexts.add('arts');
      } else {
        contexts.add('general');
      }
    }

    return Array.from(contexts);
  }

  /**
   * Generate passage using OpenAI
   */
  async generatePassage(questionContent, questionId) {
    const { quotes, vocabularyWord, questionType, contextClues } = questionContent;
    
    let prompt = '';
    
    if (questionType === 'vocabulary' && vocabularyWord) {
      prompt = `Generate a 100-150 word SAT-style reading passage that naturally uses the word "${vocabularyWord}" in context. The passage should:

1. Be about ${contextClues[0] || 'general academic'} topics
2. Use "${vocabularyWord}" naturally in a way that demonstrates its meaning
3. Be appropriate for SAT reading comprehension
4. Be well-written and informative
5. Not mention that it's about vocabulary or word definitions

Focus on creating a coherent, engaging passage where "${vocabularyWord}" appears naturally.`;

    } else if (quotes.length > 0) {
      prompt = `Generate a 150-200 word SAT-style reading passage that naturally incorporates the following quoted text:

${quotes.map(q => `"${q}"`).join('\n')}

The passage should:
1. Be about ${contextClues[0] || 'general academic'} topics  
2. Include the quoted text naturally and seamlessly
3. Provide proper context for the quotes
4. Be appropriate for SAT reading comprehension
5. Be well-written and informative

Create a coherent passage where these quotes fit naturally into the narrative.`;
    } else {
      this.log(`No suitable content found for passage generation: ${questionId}`);
      return null;
    }

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system", 
            content: "You are an expert SAT passage writer. Create high-quality, coherent passages suitable for SAT reading comprehension questions. Focus on academic topics and natural language flow."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 300,
        temperature: 0.7
      });

      const generatedPassage = response.choices[0].message.content.trim();
      
      // Basic validation
      if (generatedPassage.length < 50) {
        throw new Error('Generated passage too short');
      }

      // Validate that vocabulary word appears in passage if it's a vocab question
      if (vocabularyWord && !generatedPassage.toLowerCase().includes(vocabularyWord.toLowerCase())) {
        throw new Error(`Generated passage doesn't contain vocabulary word: ${vocabularyWord}`);
      }

      // Validate that quotes appear in passage (flexible matching)
      for (const quote of quotes) {
        // Check for exact match first
        if (generatedPassage.includes(quote)) {
          continue;
        }
        
        // Check for substantial word overlap (70%+ words match)
        const quoteWords = quote.toLowerCase().split(/\s+/).filter(w => w.length > 2);
        const passageWords = generatedPassage.toLowerCase().split(/\s+/);
        const matchingWords = quoteWords.filter(word => passageWords.some(pw => pw.includes(word) || word.includes(pw)));
        
        if (matchingWords.length < quoteWords.length * 0.7) {
          throw new Error(`Generated passage doesn't contain sufficient content from quote: ${quote.substring(0, 50)}...`);
        }
      }

      this.log(`Successfully generated passage for question ${questionId} (${generatedPassage.length} characters)`);
      return generatedPassage;

    } catch (error) {
      this.log(`Error generating passage for question ${questionId}: ${error.message}`);
      return null;
    }
  }

  /**
   * Create passage record and link to question
   */
  async createPassageAndLink(questionId, passageContent) {
    try {
      // Create new passage record
      const passageId = `generated-${questionId}`;
      
      await db.insert(passages).values({
        id: passageId,
        textHtml: `<p>${passageContent}</p>`,
        lengthType: 'medium',
        readingBand: null,
        themesJson: null,
        restrictedTopicsJson: null,
        version: 1,
        active: true
      });

      // Create passage-item association with proper order_index
      await db.insert(passageItems).values({
        itemId: questionId,
        passageId: passageId,
        orderIndex: 1 // Fix the missing order_index issue from Phase 1
      });

      // Clear the problematic passage_html since we now have proper association
      await db.update(items)
        .set({ passageHtml: null })
        .where(eq(items.id, questionId));

      this.log(`Created passage and linked to question ${questionId}`);
      return true;

    } catch (error) {
      this.log(`Error creating passage for question ${questionId}: ${error.message}`);
      return false;
    }
  }

  /**
   * Process a single question
   */
  async processQuestion(question) {
    this.log(`Processing question ${question.id}`);
    
    const questionContent = this.extractQuestionContent(question.stemHtml);
    
    if (!questionContent.quotes.length && !questionContent.vocabularyWord) {
      this.log(`No suitable content for generation found in question ${question.id}`);
      this.failedCount++;
      return false;
    }

    // Generate passage
    const passageContent = await this.generatePassage(questionContent, question.id);
    
    if (!passageContent) {
      this.failedCount++;
      return false;
    }

    // Create passage and link
    const success = await this.createPassageAndLink(question.id, passageContent);
    
    if (success) {
      this.generatedCount++;
      return true;
    } else {
      this.failedCount++;
      return false;
    }
  }

  /**
   * Get all questions with content mismatches
   */
  async getContentMismatchQuestions() {
    const problematicQuestions = await db.select()
      .from(items)
      .where(
        and(
          sql`stem_html ~* '"[^"]{20,}"'`, // Has substantial quoted content
          sql`passage_html IS NOT NULL`,   // Has passage content
          sql`position(substring(stem_html from '"([^"]{20,})"') in passage_html) = 0` // Quote not in passage
        )
      );

    this.log(`Found ${problematicQuestions.length} questions needing passage generation`);
    return problematicQuestions;
  }

  /**
   * Main generation process
   */
  async generate() {
    this.log('Starting Phase 2: Passage Generation');
    this.log(`Batch size: ${this.batchSize}`);

    // Ensure logs directory exists
    if (!fs.existsSync('logs')) {
      fs.mkdirSync('logs');
    }

    const questions = await this.getContentMismatchQuestions();
    
    if (questions.length === 0) {
      this.log('No questions needing passage generation found.');
      return;
    }

    // Process in batches with API rate limiting consideration
    for (let i = 0; i < questions.length; i += this.batchSize) {
      const batch = questions.slice(i, i + this.batchSize);
      this.log(`Processing batch ${Math.floor(i / this.batchSize) + 1}: questions ${i + 1}-${Math.min(i + this.batchSize, questions.length)}`);

      for (const question of batch) {
        try {
          await this.processQuestion(question);
          
          // Small delay to respect API rate limits
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (error) {
          this.log(`Error processing question ${question.id}: ${error.message}`);
          this.failedCount++;
        }
      }

      // Progress report
      const progress = Math.min(i + this.batchSize, questions.length);
      const percentage = ((progress / questions.length) * 100).toFixed(1);
      this.log(`Progress: ${progress}/${questions.length} (${percentage}%) - Generated: ${this.generatedCount}, Failed: ${this.failedCount}`);

      // Longer delay between batches
      if (i + this.batchSize < questions.length) {
        this.log('Waiting 2 seconds before next batch...');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    this.log('Phase 2 Generation Complete');
    this.log(`Final Results: ${this.generatedCount} generated, ${this.failedCount} failed`);
    this.log(`Success Rate: ${((this.generatedCount / questions.length) * 100).toFixed(1)}%`);
  }
}

// Run the generator if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const generator = new PassageGenerationService();
  generator.generate().catch(console.error);
}

export { PassageGenerationService };
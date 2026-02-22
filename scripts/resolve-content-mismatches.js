#!/usr/bin/env node

/**
 * Phase 1: Content Matching Resolution System
 * Systematically resolves Type 3 content mismatches by finding correct passages
 */

import { db } from '../server/db.ts';
import { items, passages, passageItems } from '../shared/schema.ts';
import { eq, sql, and, or } from 'drizzle-orm';
import fs from 'fs';

class ContentMismatchResolver {
  constructor() {
    this.resolvedCount = 0;
    this.failedCount = 0;
    this.batchSize = 50;
    this.logFile = `content-mismatch-resolution-${Date.now()}.log`;
  }

  log(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(logMessage);
    
    // Also write to log file
    fs.appendFileSync(`logs/${this.logFile}`, logMessage + '\n');
  }

  /**
   * Extract quoted content from question stem
   */
  extractQuotedContent(stemHtml) {
    const matches = stemHtml.match(/"([^"]{20,})"/g);
    if (!matches) return [];
    
    return matches.map(match => match.slice(1, -1)); // Remove quotes
  }

  /**
   * Extract key vocabulary words from questions about word meanings
   */
  extractVocabularyWords(stemHtml) {
    const vocabPatterns = [
      /meaning of ['"`](\w+)['"`]/i,
      /word ['"`](\w+)['"`] most nearly means/i,
      /['"`](\w+)['"`] most nearly means/i
    ];

    for (const pattern of vocabPatterns) {
      const match = stemHtml.match(pattern);
      if (match) {
        return [match[1]];
      }
    }
    return [];
  }

  /**
   * Search for passages containing the target content
   */
  async findMatchingPassages(targetQuotes, vocabularyWords) {
    const allPassages = await db.select().from(passages);
    const matches = [];

    for (const passage of allPassages) {
      let score = 0;
      const passageText = passage.textHtml.toLowerCase();
      
      // Check for exact quote matches (highest priority)
      for (const quote of targetQuotes) {
        if (passageText.includes(quote.toLowerCase())) {
          score += 100; // High score for exact matches
          this.log(`Found exact quote match: "${quote.substring(0, 50)}..."`);
        }
      }

      // Check for vocabulary words (medium priority)
      for (const word of vocabularyWords) {
        if (passageText.includes(word.toLowerCase())) {
          score += 50; // Medium score for vocabulary matches
          this.log(`Found vocabulary match: "${word}"`);
        }
      }

      if (score > 0) {
        matches.push({ passage, score });
      }
    }

    return matches.sort((a, b) => b.score - a.score);
  }

  /**
   * Process a single question with content mismatch
   */
  async processQuestion(question) {
    this.log(`Processing question ${question.id}`);
    
    const quotedContent = this.extractQuotedContent(question.stemHtml);
    const vocabularyWords = this.extractVocabularyWords(question.stemHtml);
    
    this.log(`Extracted quotes: ${quotedContent.length}, vocabulary: ${vocabularyWords.length}`);

    if (quotedContent.length === 0 && vocabularyWords.length === 0) {
      this.log(`No searchable content found in question ${question.id}`);
      this.failedCount++;
      return false;
    }

    const matchingPassages = await this.findMatchingPassages(quotedContent, vocabularyWords);

    if (matchingPassages.length === 0) {
      this.log(`No matching passages found for question ${question.id}`);
      this.failedCount++;
      return false;
    }

    const bestMatch = matchingPassages[0];
    this.log(`Found best match with score ${bestMatch.score} for question ${question.id}`);

    // Check if this question already has a passage association
    const existingLink = await db.select()
      .from(passageItems)
      .where(eq(passageItems.itemId, question.id));

    if (existingLink.length > 0) {
      // Update existing association
      await db.update(passageItems)
        .set({ passageId: bestMatch.passage.id })
        .where(eq(passageItems.itemId, question.id));
      this.log(`Updated existing passage association for question ${question.id}`);
    } else {
      // Create new association
      await db.insert(passageItems).values({
        itemId: question.id,
        passageId: bestMatch.passage.id
      });
      this.log(`Created new passage association for question ${question.id}`);
    }

    // Clear the problematic passage_html since we now have a proper association
    await db.update(items)
      .set({ passageHtml: null })
      .where(eq(items.id, question.id));

    this.log(`Successfully resolved question ${question.id}`);
    this.resolvedCount++;
    return true;
  }

  /**
   * Get all questions with Type 3 content mismatches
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

    this.log(`Found ${problematicQuestions.length} questions with content mismatches`);
    return problematicQuestions;
  }

  /**
   * Main resolution process
   */
  async resolve() {
    this.log('Starting Phase 1: Content Mismatch Resolution');
    this.log(`Batch size: ${this.batchSize}`);

    // Ensure logs directory exists
    if (!fs.existsSync('logs')) {
      fs.mkdirSync('logs');
    }

    const questions = await this.getContentMismatchQuestions();
    
    if (questions.length === 0) {
      this.log('No content mismatches found. Resolution complete.');
      return;
    }

    // Process in batches
    for (let i = 0; i < questions.length; i += this.batchSize) {
      const batch = questions.slice(i, i + this.batchSize);
      this.log(`Processing batch ${Math.floor(i / this.batchSize) + 1}: questions ${i + 1}-${Math.min(i + this.batchSize, questions.length)}`);

      for (const question of batch) {
        try {
          await this.processQuestion(question);
        } catch (error) {
          this.log(`Error processing question ${question.id}: ${error.message}`);
          this.failedCount++;
        }
      }

      // Progress report
      const progress = Math.min(i + this.batchSize, questions.length);
      const percentage = ((progress / questions.length) * 100).toFixed(1);
      this.log(`Progress: ${progress}/${questions.length} (${percentage}%) - Resolved: ${this.resolvedCount}, Failed: ${this.failedCount}`);
    }

    this.log('Phase 1 Resolution Complete');
    this.log(`Final Results: ${this.resolvedCount} resolved, ${this.failedCount} failed`);
    this.log(`Success Rate: ${((this.resolvedCount / questions.length) * 100).toFixed(1)}%`);
  }
}

// Run the resolver if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const resolver = new ContentMismatchResolver();
  resolver.resolve().catch(console.error);
}

export { ContentMismatchResolver };
#!/usr/bin/env tsx

/**
 * Math Answer Corrector - Validates and corrects math question answer keys
 * Focuses on baseline/diagnostic and daily drop math questions
 */

import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';

interface ValidationResult {
  id: string;
  currentAnswer: string;
  aiAnswer: string;
  confidence: number;
  shouldUpdate: boolean;
  reasoning: string;
}

class MathAnswerCorrector {
  private openai: OpenAI;
  private processed = 0;
  private corrected = 0;
  private logFile: string;

  constructor() {
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.logFile = path.join(process.cwd(), 'out', 'math-corrections.log');
    
    // Ensure output directory exists
    const outDir = path.join(process.cwd(), 'out');
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }
  }

  private log(message: string) {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${message}\n`;
    fs.appendFileSync(this.logFile, logEntry);
    console.log(message);
  }

  private async validateMathQuestion(question: any): Promise<ValidationResult> {
    const prompt = `You are validating a SAT math question. Analyze the question and determine the correct answer.

Question: ${question.stemHtml || question.stemTex}

Answer Choices:
A) ${question.choiceA}
B) ${question.choiceB}  
C) ${question.choiceC}
D) ${question.choiceD}

Current stored answer: ${question.correctChoice}

Instructions:
1. Solve the math problem step by step
2. Identify the correct answer choice (A, B, C, or D)
3. Rate your confidence (0.0 to 1.0)
4. Provide brief reasoning

Respond in JSON format:
{
  "correct_answer": "A|B|C|D",
  "confidence": 0.95,
  "reasoning": "Brief explanation of the solution"
}`;

    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const result = JSON.parse(response.choices[0].message.content!);
      
      return {
        id: question.id,
        currentAnswer: question.correctChoice,
        aiAnswer: result.correct_answer,
        confidence: result.confidence,
        shouldUpdate: result.correct_answer !== question.correctChoice && result.confidence >= 0.7,
        reasoning: result.reasoning
      };
    } catch (error) {
      this.log(`Error validating question ${question.id}: ${error}`);
      return {
        id: question.id,
        currentAnswer: question.correctChoice,
        aiAnswer: 'ERROR',
        confidence: 0,
        shouldUpdate: false,
        reasoning: `Validation failed: ${error}`
      };
    }
  }

  private async updateQuestionAnswer(questionId: string, newAnswer: string): Promise<boolean> {
    try {
      const { db } = await import('../server/db.js');
      const { items } = await import('../shared/schema.js');
      const { eq } = await import('drizzle-orm');

      await db.update(items)
        .set({ correctChoice: newAnswer })
        .where(eq(items.id, questionId));
      
      return true;
    } catch (error) {
      this.log(`Error updating question ${questionId}: ${error}`);
      return false;
    }
  }

  async correctMathQuestions(dryRun = true) {
    this.log(`Starting math answer correction (dry run: ${dryRun})`);
    
    try {
      // Load math questions from baseline/diagnostic and daily drop
      const { db } = await import('../server/db.js');
      const { items } = await import('../shared/schema.js');
      const { eq, and, or, like } = await import('drizzle-orm');

      // Get math questions from daily drop specifically
      const mathQuestions = await db.select().from(items).where(
        and(
          eq(items.section, 'math'),
          like(items.id, 'dd_math_%') // Daily drop math questions
        )
      );

      this.log(`Found ${mathQuestions.length} math questions to validate`);

      const results: ValidationResult[] = [];

      for (let i = 0; i < mathQuestions.length; i++) {
        const question = mathQuestions[i];
        this.processed++;

        this.log(`[${i + 1}/${mathQuestions.length}] Validating ${question.id}...`);

        const result = await this.validateMathQuestion(question);
        results.push(result);

        if (result.shouldUpdate) {
          this.log(`❌ Question ${question.id}: ${result.currentAnswer} → ${result.aiAnswer} (confidence: ${result.confidence})`);
          this.log(`   Reasoning: ${result.reasoning}`);
          
          if (!dryRun) {
            const updated = await this.updateQuestionAnswer(question.id, result.aiAnswer);
            if (updated) {
              this.corrected++;
              this.log(`✅ Updated question ${question.id} answer key`);
            }
          } else {
            this.log(`   [DRY RUN] Would update answer key`);
          }
        } else if (result.aiAnswer === result.currentAnswer) {
          this.log(`✅ Question ${question.id}: Answer confirmed as ${result.currentAnswer} (confidence: ${result.confidence})`);
        } else {
          this.log(`⚠️  Question ${question.id}: Low confidence disagreement (confidence: ${result.confidence})`);
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Generate summary report
      const corrections = results.filter(r => r.shouldUpdate);
      const confirmed = results.filter(r => r.aiAnswer === r.currentAnswer && r.confidence >= 0.7);
      const lowConfidence = results.filter(r => r.confidence < 0.7);

      this.log('\n=== MATH CORRECTION SUMMARY ===');
      this.log(`Total questions processed: ${results.length}`);
      this.log(`Questions needing correction: ${corrections.length}`);
      this.log(`Questions confirmed correct: ${confirmed.length}`);
      this.log(`Low confidence results: ${lowConfidence.length}`);
      
      if (!dryRun) {
        this.log(`Successfully corrected: ${this.corrected}`);
      }

      // Save detailed results
      const reportFile = path.join(process.cwd(), 'out', `math-corrections-${new Date().toISOString().split('T')[0]}.json`);
      fs.writeFileSync(reportFile, JSON.stringify(results, null, 2));
      this.log(`Detailed results saved to: ${reportFile}`);

      return results;

    } catch (error) {
      this.log(`Fatal error: ${error}`);
      throw error;
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = !args.includes('--commit');
  
  if (dryRun) {
    console.log('Running in DRY RUN mode. Use --commit to actually update the database.');
  }

  const corrector = new MathAnswerCorrector();
  await corrector.correctMathQuestions(dryRun);
}

main().catch(console.error);

export { MathAnswerCorrector };
import OpenAI from 'openai';
import { db } from '../server/db';
import { items } from '../shared/schema';
import { eq, and } from 'drizzle-orm';

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Valid SAT score levels
const VALID_SAT_SCORES = [500, 520, 540, 560, 580, 600, 620, 640, 660, 680, 700, 740];

interface ValidationResult {
  questionId: string;
  oldScore: number | null;
  newScore: number;
  updated: boolean;
  error?: string;
}

class SATScoreValidator {
  private processedCount = 0;
  private updatedCount = 0;
  private errorCount = 0;

  /**
   * Validate a single question's SAT score using OpenAI
   */
  async validateQuestion(questionText: string, choices: string[], currentScore: number | null): Promise<number> {
    try {
      // Format the question for OpenAI
      const formattedQuestion = this.formatQuestion(questionText, choices);
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert SAT math question classifier. Classify the following SAT math question into one of these SAT Scores: 500, 520, 540, 560, 580, 600, 620, 640, 660, 680, 700, 740. 

Score Guidelines:
- 500-540: Basic algebra, simple arithmetic
- 560-580: Standard algebra, basic geometry
- 600-620: Intermediate algebra, coordinate geometry
- 640-660: Advanced algebra, trigonometry basics
- 680-700: Complex problem solving, advanced concepts
- 720-740: Highly challenging, multiple concepts combined

Respond with only the score number.`
          },
          {
            role: "user",
            content: formattedQuestion
          }
        ],
        temperature: 0.1,
        max_tokens: 10
      });

      const scoreText = response.choices[0].message.content?.trim();
      const score = parseInt(scoreText || '');

      if (!VALID_SAT_SCORES.includes(score)) {
        throw new Error(`Invalid score returned: ${scoreText}`);
      }

      return score;
    } catch (error) {
      console.error('OpenAI API error:', error);
      throw error;
    }
  }

  /**
   * Format question text and choices for OpenAI
   */
  private formatQuestion(questionText: string, choices: string[]): string {
    let formatted = questionText;
    
    if (choices && choices.length > 0) {
      formatted += '\n\nAnswer choices:';
      choices.forEach((choice, index) => {
        const letter = String.fromCharCode(65 + index); // A, B, C, D
        formatted += `\n${letter}) ${choice}`;
      });
    }
    
    return formatted;
  }

  /**
   * Process a single question by ID
   */
  async processSingleQuestion(questionId: string): Promise<ValidationResult> {
    try {
      // Get question from database
      const [question] = await db
        .select()
        .from(items)
        .where(and(eq(items.id, questionId), eq(items.section, 'math'), eq(items.active, true)));

      if (!question) {
        throw new Error(`Question not found: ${questionId}`);
      }

      const choices = [
        question.choiceA,
        question.choiceB,
        question.choiceC,
        question.choiceD
      ].filter(Boolean);

      // Validate with OpenAI
      const newScore = await this.validateQuestion(
        question.stemHtml || question.stemTex || '',
        choices,
        question.satScore
      );

      const result: ValidationResult = {
        questionId: question.id,
        oldScore: question.satScore,
        newScore,
        updated: false
      };

      // Update if scores differ
      if (question.satScore !== newScore) {
        await db
          .update(items)
          .set({ satScore: newScore })
          .where(eq(items.id, questionId));
        
        result.updated = true;
        this.updatedCount++;
        
        console.log(`✅ Updated ${questionId}: ${question.satScore} → ${newScore}`);
      } else {
        console.log(`✓ Validated ${questionId}: ${newScore} (no change)`);
      }

      this.processedCount++;
      return result;

    } catch (error) {
      this.errorCount++;
      const result: ValidationResult = {
        questionId,
        oldScore: null,
        newScore: 0,
        updated: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
      
      console.error(`❌ Error processing ${questionId}:`, error);
      return result;
    }
  }

  /**
   * Process all math questions in batch
   */
  async processBatch(limit?: number): Promise<ValidationResult[]> {
    console.log('🚀 Starting batch SAT score validation...');
    
    // Get all active math questions (filter by bank if specified in args)
    const bankFilter = process.argv.includes('advanced') ? eq(items.bank, 'advanced') : undefined;
    const whereConditions = bankFilter 
      ? and(eq(items.section, 'math'), eq(items.active, true), bankFilter)
      : and(eq(items.section, 'math'), eq(items.active, true));
    
    const questions = await db
      .select()
      .from(items)
      .where(whereConditions)
      .limit(limit || 10000); // Default large limit if none specified
    console.log(`📊 Found ${questions.length} math questions to process`);

    const results: ValidationResult[] = [];
    const batchSize = 50; // Larger batches for Tier 4 rate limits

    for (let i = 0; i < questions.length; i += batchSize) {
      const batch = questions.slice(i, i + batchSize);
      console.log(`\n🔄 Processing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(questions.length/batchSize)} (questions ${i + 1}-${Math.min(i + batchSize, questions.length)})`);

      // Process batch in parallel - no delays needed for Tier 4
      const batchPromises = batch.map(async (question) => {
        
        const choices = [
          question.choiceA,
          question.choiceB,
          question.choiceC,
          question.choiceD
        ].filter(Boolean);

        try {
          const newScore = await this.validateQuestion(
            question.stemHtml || question.stemTex || '',
            choices,
            question.satScore
          );

          const result: ValidationResult = {
            questionId: question.id,
            oldScore: question.satScore,
            newScore,
            updated: false
          };

          // Update if scores differ
          if (question.satScore !== newScore) {
            await db
              .update(items)
              .set({ satScore: newScore })
              .where(eq(items.id, question.id));
            
            result.updated = true;
            this.updatedCount++;
            
            console.log(`  ✅ Updated ${question.id}: ${question.satScore} → ${newScore}`);
          } else {
            console.log(`  ✓ Validated ${question.id}: ${newScore}`);
          }

          this.processedCount++;
          return result;

        } catch (error) {
          this.errorCount++;
          const result: ValidationResult = {
            questionId: question.id,
            oldScore: question.satScore,
            newScore: 0,
            updated: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          };
          
          console.error(`  ❌ Error processing ${question.id}:`, error);
          return result;
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // No delay needed for Tier 4 rate limits
    }

    this.printSummary();
    return results;
  }

  /**
   * Print processing summary
   */
  private printSummary(): void {
    console.log('\n📈 VALIDATION SUMMARY');
    console.log('═'.repeat(50));
    console.log(`Total Processed: ${this.processedCount}`);
    console.log(`Updated: ${this.updatedCount}`);
    console.log(`Errors: ${this.errorCount}`);
    console.log(`Success Rate: ${((this.processedCount - this.errorCount) / this.processedCount * 100).toFixed(1)}%`);
    
    if (this.updatedCount > 0) {
      console.log(`Update Rate: ${(this.updatedCount / this.processedCount * 100).toFixed(1)}%`);
    }
  }

  /**
   * Reset counters for new run
   */
  reset(): void {
    this.processedCount = 0;
    this.updatedCount = 0;
    this.errorCount = 0;
  }
}

// CLI interface
async function main() {
  const validator = new SATScoreValidator();
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('SAT Score Validator Usage:');
    console.log('  npm run validate-scores single <question_id>  # Validate single question');
    console.log('  npm run validate-scores batch [limit]         # Validate all questions (optional limit)');
    return;
  }

  const mode = args[0];

  try {
    if (mode === 'single') {
      const questionId = args[1];
      if (!questionId) {
        console.error('Error: Question ID required for single mode');
        return;
      }
      
      console.log(`🔍 Validating single question: ${questionId}`);
      const result = await validator.processSingleQuestion(questionId);
      
      console.log('\n📊 RESULT:');
      console.log(`Question ID: ${result.questionId}`);
      console.log(`Old Score: ${result.oldScore}`);
      console.log(`New Score: ${result.newScore}`);
      console.log(`Updated: ${result.updated ? 'Yes' : 'No'}`);
      if (result.error) {
        console.log(`Error: ${result.error}`);
      }
      
    } else if (mode === 'batch') {
      const limit = args[1] ? parseInt(args[1]) : undefined;
      
      if (limit) {
        console.log(`🔄 Running batch validation (limit: ${limit} questions)`);
      } else {
        console.log('🔄 Running full batch validation');
      }
      
      await validator.processBatch(limit);
      
    } else {
      console.error(`Error: Unknown mode '${mode}'. Use 'single' or 'batch'.`);
    }
    
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

// Export for use in other scripts
export { SATScoreValidator, ValidationResult };

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
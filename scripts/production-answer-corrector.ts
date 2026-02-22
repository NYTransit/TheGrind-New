import { drizzle } from 'drizzle-orm/neon-serverless';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import ws from 'ws';
import fs from 'fs';

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface CorrectionResult {
  id: string;
  oldAnswer: string;
  newAnswer: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  reasoning?: string;
}

interface ProcessingStats {
  processed: number;
  corrected: number;
  highConfidence: number;
  errors: number;
  startTime: Date;
}

class ProductionAnswerCorrector {
  private stats: ProcessingStats = {
    processed: 0,
    corrected: 0,
    highConfidence: 0,
    errors: 0,
    startTime: new Date()
  };
  
  private logFile = `correction-${Date.now()}.log`;
  
  private clean(html: string): string {
    return html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';
  }
  
  private log(message: string) {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${message}\n`;
    console.log(message);
    fs.appendFileSync(this.logFile, logEntry);
  }
  
  private extractAnswer(response: string): { answer: string; confidence: 'HIGH' | 'MEDIUM' | 'LOW'; reasoning?: string } {
    const text = response.toLowerCase();
    
    // Look for explicit answer patterns
    let answer = '';
    let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
    
    // High confidence patterns
    const highConfidencePatterns = [
      /(?:correct answer is|answer is|the answer is)\s*([abcd])/i,
      /^([abcd])[\.\)\s]/i,
      /therefore[^abcd]*([abcd])/i
    ];
    
    for (const pattern of highConfidencePatterns) {
      const match = response.match(pattern);
      if (match) {
        answer = match[1].toUpperCase();
        confidence = 'HIGH';
        break;
      }
    }
    
    // Medium confidence patterns
    if (!answer) {
      const mediumPatterns = [
        /\b([abcd])\b.*(?:correct|right)/i,
        /choice\s*([abcd])/i
      ];
      
      for (const pattern of mediumPatterns) {
        const match = response.match(pattern);
        if (match) {
          answer = match[1].toUpperCase();
          confidence = 'MEDIUM';
          break;
        }
      }
    }
    
    // Low confidence fallback
    if (!answer) {
      const fallbackMatch = response.match(/\b([abcd])\b/i);
      if (fallbackMatch) {
        answer = fallbackMatch[1].toUpperCase();
        confidence = 'LOW';
      }
    }
    
    return {
      answer: answer || 'UNKNOWN',
      confidence,
      reasoning: response.length > 100 ? response.substring(0, 200) + '...' : response
    };
  }
  
  private async correctQuestion(question: any): Promise<CorrectionResult | null> {
    const stem = this.clean(question.stem_html);
    const passage = this.clean(question.passage_html);
    
    if (!stem || stem.length < 10) return null;
    
    const choices = [
      `A) ${this.clean(question.choice_a)}`,
      `B) ${this.clean(question.choice_b)}`,
      `C) ${this.clean(question.choice_c)}`,
      `D) ${this.clean(question.choice_d)}`
    ];
    
    // Check for invalid choices
    if (choices.some(c => c.length < 3)) return null;
    
    const isPassage = passage && passage.length > 50;
    const isMath = question.section === 'math';
    
    const prompt = isPassage 
      ? `I am taking the SAT. Here is a ${isMath ? 'math' : 'English'} question with a passage:

PASSAGE:
${passage}

QUESTION:
${stem}

${choices.join('\n')}

Solve this step-by-step and determine the correct answer. Explain your reasoning clearly and state "The correct answer is [A/B/C/D]" at the end.`
      : `I am taking the SAT. Here is a ${isMath ? 'math' : 'English'} question:

${stem}

${choices.join('\n')}

Solve this step-by-step and determine the correct answer. Explain your reasoning clearly and state "The correct answer is [A/B/C/D]" at the end.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [{ role: "user", content: prompt }],
        max_tokens: 400,
        temperature: 0
      });

      const responseText = response.choices[0].message.content || '';
      const { answer, confidence, reasoning } = this.extractAnswer(responseText);
      
      return {
        id: question.id,
        oldAnswer: question.correct_choice,
        newAnswer: answer,
        confidence,
        reasoning
      };
      
    } catch (error) {
      this.stats.errors++;
      return null;
    }
  }
  
  private async processBatch(questions: any[]): Promise<CorrectionResult[]> {
    const corrections: CorrectionResult[] = [];
    
    for (const question of questions) {
      const result = await this.correctQuestion(question);
      
      if (result && result.newAnswer !== 'UNKNOWN' && result.newAnswer !== result.oldAnswer) {
        corrections.push(result);
        
        if (result.confidence === 'HIGH') {
          this.stats.highConfidence++;
        }
      }
      
      this.stats.processed++;
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    
    return corrections;
  }
  
  private async applyCorrections(corrections: CorrectionResult[]) {
    for (const correction of corrections) {
      try {
        await db.execute(sql`
          UPDATE items 
          SET correct_choice = ${correction.newAnswer} 
          WHERE id = ${correction.id}
        `);
        
        this.stats.corrected++;
        this.log(`CORRECTED: ${correction.id} - ${correction.oldAnswer} → ${correction.newAnswer} (${correction.confidence})`);
        
      } catch (error) {
        this.log(`ERROR updating ${correction.id}: ${error}`);
        this.stats.errors++;
      }
    }
  }
  
  private printProgress() {
    const elapsed = (Date.now() - this.stats.startTime.getTime()) / 1000;
    const rate = this.stats.processed / elapsed * 60;
    
    this.log(`
Progress Update:
- Processed: ${this.stats.processed}
- Corrected: ${this.stats.corrected}
- High confidence: ${this.stats.highConfidence}
- Errors: ${this.stats.errors}
- Rate: ${rate.toFixed(1)} questions/minute
- Elapsed: ${Math.floor(elapsed / 60)}m ${Math.floor(elapsed % 60)}s`);
  }
  
  public async runCorrection(batchSize: number = 25, maxQuestions: number = 16101) {
    this.log('PRODUCTION ANSWER CORRECTION SYSTEM');
    this.log('==================================');
    this.log(`Starting correction of up to ${maxQuestions} questions in batches of ${batchSize}`);
    
    let offset = 0;
    
    while (this.stats.processed < maxQuestions) {
      try {
        // Get next batch
        const result = await db.execute(sql`
          SELECT id, section, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice
          FROM items 
          WHERE correct_choice IS NOT NULL AND correct_choice != ''
          ORDER BY section, id
          LIMIT ${batchSize} OFFSET ${offset}
        `);
        
        const questions = result.rows || result;
        if (questions.length === 0) break;
        
        // Process batch
        const corrections = await this.processBatch(questions);
        
        // Apply corrections
        if (corrections.length > 0) {
          await this.applyCorrections(corrections);
        }
        
        offset += batchSize;
        
        // Progress update every 100 questions
        if (this.stats.processed % 100 === 0) {
          this.printProgress();
        }
        
        // Brief pause between batches
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (dbError) {
        this.log(`Database error, retrying in 5s: ${dbError}`);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
    
    this.log('\nFINAL RESULTS:');
    this.log('==============');
    this.printProgress();
    
    const accuracy = this.stats.processed > 0 ? (this.stats.corrected / this.stats.processed * 100) : 0;
    this.log(`Correction rate: ${accuracy.toFixed(2)}%`);
    this.log(`Log file: ${this.logFile}`);
    
    return this.stats;
  }
}

// CLI usage
if (require.main === module) {
  const corrector = new ProductionAnswerCorrector();
  const batchSize = parseInt(process.argv[2]) || 25;
  const maxQuestions = parseInt(process.argv[3]) || 16101;
  
  corrector.runCorrection(batchSize, maxQuestions)
    .then(stats => {
      console.log('\nCorrection completed successfully!');
      process.exit(0);
    })
    .catch(error => {
      console.error('Correction failed:', error);
      process.exit(1);
    });
}

export { ProductionAnswerCorrector };
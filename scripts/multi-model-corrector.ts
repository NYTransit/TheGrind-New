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

interface ModelConfig {
  name: string;
  available: boolean;
  rateLimitRPM: number;
}

interface CorrectionResult {
  id: string;
  oldAnswer: string;
  newAnswer: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  model: string;
}

class MultiModelCorrector {
  private models: ModelConfig[] = [
    { name: 'gpt-4o', available: true, rateLimitRPM: 500 },
    { name: 'gpt-4o-mini', available: true, rateLimitRPM: 1000 },
    { name: 'o1-preview', available: false, rateLimitRPM: 20 },
    { name: 'o1-mini', available: false, rateLimitRPM: 50 }
  ];
  
  private stats = {
    processed: 0,
    corrected: 0,
    startTime: new Date(),
    byModel: {} as Record<string, { processed: number; corrected: number }>,
    estimatedTotal: 0,
    lastProgressTime: new Date()
  };
  
  private logFile = `multi-model-correction-${Date.now()}.log`;
  
  private clean(html: string): string {
    return html?.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim() || '';
  }
  
  private log(message: string) {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${message}\n`;
    console.log(message);
    fs.appendFileSync(this.logFile, logEntry);
  }
  
  private async testModels(): Promise<ModelConfig[]> {
    this.log('Testing model availability...');
    const availableModels: ModelConfig[] = [];
    
    const testModels = [
      'gpt-4o',
      'gpt-4o-mini',
      'gpt-4-turbo',
      'gpt-3.5-turbo'
    ];
    
    for (const modelName of testModels) {
      try {
        await openai.chat.completions.create({
          model: modelName,
          messages: [{ role: 'user', content: 'Test' }],
          max_tokens: 1
        });
        
        const rpm = modelName.includes('mini') ? 1000 : 500;
        availableModels.push({
          name: modelName,
          available: true,
          rateLimitRPM: rpm
        });
        
        this.log(`✓ ${modelName} - Available`);
        
      } catch (error) {
        this.log(`✗ ${modelName} - Not available`);
      }
      
      await new Promise(r => setTimeout(r, 1000));
    }
    
    return availableModels;
  }
  
  private extractAnswer(response: string, model: string): { answer: string; confidence: 'HIGH' | 'MEDIUM' | 'LOW' } {
    const text = response.toLowerCase();
    
    // High confidence patterns
    const highConfidencePatterns = [
      /(?:correct answer is|answer is|the answer is)\s*([abcd])/i,
      /^([abcd])[\.\)\s]/i,
      /therefore[^abcd]*([abcd])/i
    ];
    
    for (const pattern of highConfidencePatterns) {
      const match = response.match(pattern);
      if (match) {
        return { answer: match[1].toUpperCase(), confidence: 'HIGH' };
      }
    }
    
    // Medium confidence patterns  
    const mediumPatterns = [
      /\b([abcd])\b.*(?:correct|right)/i,
      /choice\s*([abcd])/i
    ];
    
    for (const pattern of mediumPatterns) {
      const match = response.match(pattern);
      if (match) {
        return { answer: match[1].toUpperCase(), confidence: 'MEDIUM' };
      }
    }
    
    // Low confidence fallback
    const fallbackMatch = response.match(/\b([abcd])\b/i);
    return {
      answer: fallbackMatch?.[1]?.toUpperCase() || 'UNKNOWN',
      confidence: 'LOW'
    };
  }
  
  private async correctWithModel(question: any, model: ModelConfig): Promise<CorrectionResult | null> {
    if (!this.stats.byModel[model.name]) {
      this.stats.byModel[model.name] = { processed: 0, corrected: 0 };
    }
    
    const stem = this.clean(question.stem_html);
    if (!stem || stem.length < 10) return null;
    
    const choices = [
      `A) ${this.clean(question.choice_a)}`,
      `B) ${this.clean(question.choice_b)}`,
      `C) ${this.clean(question.choice_c)}`,
      `D) ${this.clean(question.choice_d)}`
    ].join('\n');
    
    const isMath = question.section === 'math';
    
    const prompt = `I am taking the SAT. Here is a ${isMath ? 'math' : 'English'} question:

${stem}

${choices}

Solve this step-by-step and state "The correct answer is [A/B/C/D]" at the end.`;

    try {
      const response = await openai.chat.completions.create({
        model: model.name,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 200,
        temperature: 0
      });

      const responseText = response.choices[0].message.content || '';
      const { answer, confidence } = this.extractAnswer(responseText, model.name);
      
      this.stats.byModel[model.name].processed++;
      
      if (answer !== 'UNKNOWN' && answer !== question.correct_choice) {
        return {
          id: question.id,
          oldAnswer: question.correct_choice,
          newAnswer: answer,
          confidence,
          model: model.name
        };
      }
      
      return null;
      
    } catch (error) {
      this.log(`Error with ${model.name} on ${question.id}: ${error}`);
      return null;
    }
  }
  
  private async processBatch(questions: any[], models: ModelConfig[]): Promise<CorrectionResult[]> {
    const corrections: CorrectionResult[] = [];
    const questionsPerModel = Math.ceil(questions.length / models.length);
    
    // Distribute questions across models
    const modelBatches = models.map((model, index) => {
      const start = index * questionsPerModel;
      const end = Math.min(start + questionsPerModel, questions.length);
      return {
        model,
        questions: questions.slice(start, end)
      };
    });
    
    // Process all model batches in parallel
    const batchPromises = modelBatches.map(async ({ model, questions: modelQuestions }) => {
      const modelCorrections: CorrectionResult[] = [];
      
      for (const question of modelQuestions) {
        const correction = await this.correctWithModel(question, model);
        if (correction) {
          modelCorrections.push(correction);
          this.stats.byModel[model.name].corrected++;
        }
        
        // Rate limiting per model
        const delayMs = Math.ceil(60000 / model.rateLimitRPM);
        await new Promise(r => setTimeout(r, delayMs));
      }
      
      return modelCorrections;
    });
    
    // Wait for all models to complete
    const results = await Promise.all(batchPromises);
    
    // Combine results
    for (const modelResults of results) {
      corrections.push(...modelResults);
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
        this.log(`CORRECTED [${correction.model}]: ${correction.id} - ${correction.oldAnswer} → ${correction.newAnswer} (${correction.confidence})`);
        
      } catch (error) {
        this.log(`ERROR updating ${correction.id}: ${error}`);
      }
    }
  }
  
  private formatTime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }
  
  private calculateETA(): { eta: string; completion: string; rate: number } {
    const elapsed = (Date.now() - this.stats.startTime.getTime()) / 1000;
    const rate = this.stats.processed / elapsed * 60; // per minute
    
    if (rate <= 0 || this.stats.estimatedTotal <= 0) {
      return { eta: 'calculating...', completion: 'unknown', rate: 0 };
    }
    
    const remaining = this.stats.estimatedTotal - this.stats.processed;
    const etaMinutes = remaining / rate;
    const etaSeconds = etaMinutes * 60;
    
    const completionTime = new Date(Date.now() + etaSeconds * 1000);
    
    return {
      eta: this.formatTime(etaSeconds),
      completion: completionTime.toLocaleTimeString(),
      rate: rate
    };
  }
  
  private printProgress() {
    const elapsed = (Date.now() - this.stats.startTime.getTime()) / 1000;
    const { eta, completion, rate } = this.calculateETA();
    const progress = this.stats.estimatedTotal > 0 
      ? (this.stats.processed / this.stats.estimatedTotal * 100).toFixed(1) 
      : '0.0';
    
    this.log(`
╔════════════════════════════════════════════════════════════════╗
║                        PROGRESS UPDATE                         ║
╠════════════════════════════════════════════════════════════════╣
║ Progress: ${this.stats.processed}/${this.stats.estimatedTotal} (${progress}%)${' '.repeat(Math.max(0, 31 - this.stats.processed.toString().length - this.stats.estimatedTotal.toString().length - progress.length))}║
║ Corrected: ${this.stats.corrected} questions${' '.repeat(Math.max(0, 42 - this.stats.corrected.toString().length))}║  
║ Rate: ${rate.toFixed(1)} questions/minute${' '.repeat(Math.max(0, 38 - rate.toFixed(1).length))}║
║ Elapsed: ${this.formatTime(elapsed)}${' '.repeat(Math.max(0, 55 - this.formatTime(elapsed).length))}║
║ ETA: ${eta}${' '.repeat(Math.max(0, 59 - eta.length))}║
║ Est. Completion: ${completion}${' '.repeat(Math.max(0, 47 - completion.length))}║
╠════════════════════════════════════════════════════════════════╣
║                        BY MODEL                               ║
╚════════════════════════════════════════════════════════════════╝`);
    
    Object.entries(this.stats.byModel).forEach(([model, modelStats]) => {
      const accuracy = modelStats.processed > 0 ? (modelStats.corrected / modelStats.processed * 100).toFixed(1) : '0.0';
      this.log(`  ${model.padEnd(15)}: ${modelStats.processed.toString().padStart(4)} processed, ${modelStats.corrected.toString().padStart(3)} corrected (${accuracy}%)`);
    });
    
    this.stats.lastProgressTime = new Date();
  }
  
  public async runCorrection(batchSize: number = 500, maxQuestions: number = 16101) {
    this.log('MULTI-MODEL ANSWER CORRECTION SYSTEM');
    this.log('===================================');
    
    // Get total count for ETA calculations
    const countResult = await db.execute(sql`
      SELECT COUNT(*) as total
      FROM items 
      WHERE correct_choice IS NOT NULL AND correct_choice != ''
    `);
    
    this.stats.estimatedTotal = Math.min(
      maxQuestions, 
      parseInt((countResult.rows?.[0] as any)?.total || countResult[0]?.total || '0')
    );
    
    this.log(`Total questions to process: ${this.stats.estimatedTotal}`);
    
    // Test and get available models
    const availableModels = await this.testModels();
    
    if (availableModels.length === 0) {
      this.log('ERROR: No models available');
      return;
    }
    
    this.log(`Starting correction with ${availableModels.length} models, ${batchSize} questions per batch`);
    this.log(`Models: ${availableModels.map(m => m.name).join(', ')}`);
    
    const startTime = new Date();
    this.log(`Start time: ${startTime.toLocaleString()}`);
    
    // Initial ETA calculation
    const estimatedMinutes = this.stats.estimatedTotal / (batchSize * availableModels.length / 2); // Rough estimate
    const estimatedCompletion = new Date(Date.now() + estimatedMinutes * 60 * 1000);
    this.log(`Estimated completion (rough): ${estimatedCompletion.toLocaleString()}`);
    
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
        
        this.log(`Processing batch ${Math.floor(offset / batchSize) + 1}: ${questions.length} questions`);
        
        // Process with all models in parallel
        const corrections = await this.processBatch(questions, availableModels);
        
        // Apply corrections
        if (corrections.length > 0) {
          await this.applyCorrections(corrections);
        }
        
        this.stats.processed += questions.length;
        offset += batchSize;
        
        // Progress update every 500 questions or every 5 minutes
        const timeSinceLastProgress = (Date.now() - this.stats.lastProgressTime.getTime()) / 1000;
        if (this.stats.processed % 500 === 0 || timeSinceLastProgress > 300) {
          this.printProgress();
        }
        
        // Brief pause between batches
        await new Promise(r => setTimeout(r, 2000));
        
      } catch (dbError) {
        this.log(`Database error, retrying in 10s: ${dbError}`);
        await new Promise(r => setTimeout(r, 10000));
      }
    }
    
    this.log('\nFINAL RESULTS:');
    this.log('==============');
    this.printProgress();
    
    const overallAccuracy = this.stats.processed > 0 ? (this.stats.corrected / this.stats.processed * 100).toFixed(2) : '0.00';
    this.log(`Overall correction rate: ${overallAccuracy}%`);
    this.log(`Log file: ${this.logFile}`);
    
    return this.stats;
  }
}

// CLI usage
async function main() {
  const corrector = new MultiModelCorrector();
  const batchSize = parseInt(process.argv[2]) || 500;
  const maxQuestions = parseInt(process.argv[3]) || 16101;
  
  try {
    await corrector.runCorrection(batchSize, maxQuestions);
    console.log('\nMulti-model correction completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Multi-model correction failed:', error);
    process.exit(1);
  }
}

main();

export { MultiModelCorrector };
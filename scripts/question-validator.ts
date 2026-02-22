#!/usr/bin/env tsx

import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';
import { createHash } from 'crypto';

// Configuration interface
interface ValidatorConfig {
  limits: {
    'gpt-4o-mini': {
      RPM: number;
      TPM: number;
    };
  };
  openaiApiKey: string;
}

// Question structure
interface Question {
  id: string;
  subject: string;
  topic: string;
  difficulty: string;
  stem: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
  correct_letter: 'A' | 'B' | 'C' | 'D';
  explanation?: string;
}

// Validation result
interface ValidationResult {
  id: string;
  model_answer: string;
  model_confidence: number;
  agree: boolean;
  action: 'keep' | 'exclude';
  reason: string;
  tokens_in: number;
  tokens_out: number;
  latency_ms: number;
  votes?: Array<{ answer: string; confidence: number; reason: string }>;
}

// Progress tracking
interface Progress {
  lastProcessedId: string;
  processedCount: number;
  startTime: string;
  estimatedCompletion?: string;
}

class SATValidator {
  private openai: OpenAI;
  private config: ValidatorConfig;
  private rpmCounter: number = 0;
  private tpmCounter: number = 0;
  private lastMinuteReset: number = Date.now();
  private cache: Map<string, ValidationResult> = new Map();
  
  constructor(config: ValidatorConfig) {
    this.config = config;
    this.openai = new OpenAI({ apiKey: config.openaiApiKey });
    this.loadCache();
  }

  private loadCache(): void {
    try {
      const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
      if (fs.existsSync(cacheFile)) {
        const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
        this.cache = new Map(Object.entries(cacheData));
      }
    } catch (error) {
      console.warn('Could not load validation cache:', error);
    }
  }

  private saveCache(): void {
    try {
      const cacheFile = path.join(process.cwd(), 'data', 'validation_cache.json');
      const cacheData = Object.fromEntries(this.cache);
      fs.writeFileSync(cacheFile, JSON.stringify(cacheData, null, 2));
    } catch (error) {
      console.error('Could not save validation cache:', error);
    }
  }

  private getCacheKey(question: Question): string {
    const content = `${question.stem}${question.choiceA}${question.choiceB}${question.choiceC}${question.choiceD}`;
    return createHash('sha256').update(content).digest('hex');
  }

  private async rateLimitCheck(estimatedInputTokens: number): Promise<void> {
    const now = Date.now();
    
    // Reset counters every minute
    if (now - this.lastMinuteReset >= 60000) {
      this.rpmCounter = 0;
      this.tpmCounter = 0;
      this.lastMinuteReset = now;
    }

    const limits = this.config.limits['gpt-4o-mini'];
    const maxRpm = Math.floor(limits.RPM * 0.9);
    const maxTpm = Math.floor(limits.TPM * 0.9);
    const avgOutputTokens = 60;
    const estimatedTotalTokens = estimatedInputTokens + avgOutputTokens;

    // Check if we need to wait
    if (this.rpmCounter >= maxRpm || this.tpmCounter + estimatedTotalTokens > maxTpm) {
      const waitTime = 60000 - (now - this.lastMinuteReset);
      console.log(`Rate limit approaching. Waiting ${waitTime}ms...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
      this.rpmCounter = 0;
      this.tpmCounter = 0;
      this.lastMinuteReset = Date.now();
    }
  }

  private heuristicPrecheck(question: Question): { exclude: boolean; reason: string } {
    // Check for duplicate choices
    const choices = [question.choiceA, question.choiceB, question.choiceC, question.choiceD];
    const uniqueChoices = new Set(choices);
    if (uniqueChoices.size !== choices.length) {
      return { exclude: true, reason: 'duplicate choices' };
    }

    // Check for "All of the above" or "None of the above"
    const hasAOA = choices.some(choice => 
      choice.toLowerCase().includes('all of the above') || 
      choice.toLowerCase().includes('none of the above')
    );
    if (hasAOA) {
      return { exclude: true, reason: 'AOA pattern' };
    }

    // Check for negation risk
    if (question.stem.toUpperCase().includes('NOT') || question.stem.toUpperCase().includes('EXCEPT')) {
      const hasNegationMarkers = choices.some(choice => 
        choice.toLowerCase().includes('not') || 
        choice.toLowerCase().includes('never') ||
        choice.toLowerCase().includes('none')
      );
      if (!hasNegationMarkers) {
        return { exclude: true, reason: 'negation risk' };
      }
    }

    return { exclude: false, reason: '' };
  }

  private async validateWithOpenAI(question: Question): Promise<{ answer: string; confidence: number; reason: string; tokens_in: number; tokens_out: number; latency_ms: number }> {
    const prompt = `I am a student taking the digital SAT.
Question:
${question.stem}

Answer choices:
A) ${question.choiceA}
B) ${question.choiceB}
C) ${question.choiceC}
D) ${question.choiceD}

Return only:
{"answer":"<A|B|C|D>","confidence":0.00,"reason":""}`;

    const estimatedInputTokens = Math.ceil(prompt.length / 4); // Rough token estimation
    await this.rateLimitCheck(estimatedInputTokens);

    const startTime = Date.now();
    
    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You validate SAT multiple choice items. Pick exactly one letter A, B, C, or D. Return strict JSON only with keys answer, confidence, reason. Confidence is a number from 0 to 1.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.0,
        max_tokens: 120,
        response_format: { type: 'json_object' }
      });

      const latency = Date.now() - startTime;
      const usage = response.usage;
      
      // Update counters
      this.rpmCounter++;
      this.tpmCounter += (usage?.total_tokens || estimatedInputTokens + 60);

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error('Empty response from OpenAI');
      }

      const parsed = JSON.parse(content);
      
      // Validate response format
      if (!parsed.answer || !['A', 'B', 'C', 'D'].includes(parsed.answer)) {
        throw new Error('Invalid answer format');
      }

      return {
        answer: parsed.answer,
        confidence: parsed.confidence || 0,
        reason: parsed.reason || '',
        tokens_in: usage?.prompt_tokens || estimatedInputTokens,
        tokens_out: usage?.completion_tokens || 60,
        latency_ms: latency
      };

    } catch (error) {
      const latency = Date.now() - startTime;
      
      // Handle rate limiting with exponential backoff
      if (error instanceof Error && error.message.includes('429')) {
        const backoffTime = Math.random() * 2000 + 1000; // 1-3 seconds with jitter
        console.log(`Rate limited. Backing off for ${backoffTime}ms`);
        await new Promise(resolve => setTimeout(resolve, backoffTime));
        return this.validateWithOpenAI(question); // Retry
      }

      throw new Error(`OpenAI validation failed: ${error}`);
    }
  }

  private async validateQuestionWithVoting(question: Question): Promise<ValidationResult> {
    const cacheKey = this.getCacheKey(question);
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      console.log(`Using cached result for question ${question.id}`);
      return this.cache.get(cacheKey)!;
    }

    // Heuristic precheck
    const precheck = this.heuristicPrecheck(question);
    if (precheck.exclude) {
      const result: ValidationResult = {
        id: question.id,
        model_answer: '',
        model_confidence: 0,
        agree: false,
        action: 'exclude',
        reason: precheck.reason,
        tokens_in: 0,
        tokens_out: 0,
        latency_ms: 0
      };
      this.cache.set(cacheKey, result);
      return result;
    }

    try {
      // First validation attempt
      const firstAttempt = await this.validateWithOpenAI(question);
      let votes = [firstAttempt];
      let totalTokensIn = firstAttempt.tokens_in;
      let totalTokensOut = firstAttempt.tokens_out;
      let totalLatency = firstAttempt.latency_ms;

      // If confidence is low, get additional votes
      if (firstAttempt.confidence < 0.8) {
        console.log(`Low confidence (${firstAttempt.confidence}) for question ${question.id}, getting additional votes...`);
        
        for (let i = 0; i < 2; i++) {
          try {
            const additionalVote = await this.validateWithOpenAI(question);
            votes.push(additionalVote);
            totalTokensIn += additionalVote.tokens_in;
            totalTokensOut += additionalVote.tokens_out;
            totalLatency += additionalVote.latency_ms;
          } catch (error) {
            console.warn(`Failed to get additional vote ${i + 1} for question ${question.id}:`, error);
          }
        }
      }

      // Determine majority vote
      const answerCounts = votes.reduce((acc, vote) => {
        acc[vote.answer] = (acc[vote.answer] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const sortedAnswers = Object.entries(answerCounts).sort((a, b) => b[1] - a[1]);
      const majorityAnswer = sortedAnswers[0][0];
      const majorityCount = sortedAnswers[0][1];
      
      // Check if we have a clear majority
      const hasMajority = majorityCount > votes.length / 2;
      
      if (!hasMajority) {
        const result: ValidationResult = {
          id: question.id,
          model_answer: majorityAnswer,
          model_confidence: 0,
          agree: false,
          action: 'exclude',
          reason: 'no clear majority in votes',
          tokens_in: totalTokensIn,
          tokens_out: totalTokensOut,
          latency_ms: totalLatency,
          votes: votes
        };
        this.cache.set(cacheKey, result);
        return result;
      }

      // Calculate average confidence for majority answer
      const majorityVotes = votes.filter(vote => vote.answer === majorityAnswer);
      const avgConfidence = majorityVotes.reduce((sum, vote) => sum + vote.confidence, 0) / majorityVotes.length;

      // Check agreement with stored answer
      const agree = majorityAnswer === question.correct_letter;
      
      // Explanation check if available
      let explanationMismatch = false;
      if (question.explanation && !agree) {
        // Simple keyword check - if explanation mentions the stored answer prominently, there might be a mismatch
        const explanationLower = question.explanation.toLowerCase();
        const storedAnswerPattern = new RegExp(`\\b${question.correct_letter.toLowerCase()}\\b|\\bchoice\\s*${question.correct_letter.toLowerCase()}\\b`, 'g');
        explanationMismatch = storedAnswerPattern.test(explanationLower);
      }

      const action = agree ? 'keep' : 'exclude';
      const reason = agree ? 'model agrees' : explanationMismatch ? 'explanation mismatch' : 'model disagrees';

      const result: ValidationResult = {
        id: question.id,
        model_answer: majorityAnswer,
        model_confidence: avgConfidence,
        agree,
        action,
        reason,
        tokens_in: totalTokensIn,
        tokens_out: totalTokensOut,
        latency_ms: totalLatency,
        votes: votes.length > 1 ? votes : undefined
      };

      this.cache.set(cacheKey, result);
      return result;

    } catch (error) {
      const result: ValidationResult = {
        id: question.id,
        model_answer: '',
        model_confidence: 0,
        agree: false,
        action: 'exclude',
        reason: `validation error: ${error}`,
        tokens_in: 0,
        tokens_out: 0,
        latency_ms: 0
      };
      this.cache.set(cacheKey, result);
      return result;
    }
  }

  async validateDataset(questions: Question[], dryRun: boolean = false, resumeFromId?: string): Promise<{
    summary: {
      processed: number;
      kept: number;
      excluded: number;
      agreementRate: number;
      totalTokensUsed: number;
      totalCost: number;
      topExclusionReasons: Array<{ reason: string; count: number }>;
      bySubject: Record<string, { processed: number; kept: number; excluded: number }>;
      byDifficulty: Record<string, { processed: number; kept: number; excluded: number }>;
    };
    results: ValidationResult[];
  }> {
    const results: ValidationResult[] = [];
    const goodItems: Question[] = [];
    const badItems: Array<Question & ValidationResult> = [];
    
    // Resume logic
    let startIndex = 0;
    if (resumeFromId) {
      startIndex = questions.findIndex(q => q.id === resumeFromId) + 1;
      console.log(`Resuming from question ${resumeFromId} (index ${startIndex})`);
    }

    const questionsToProcess = questions.slice(startIndex);
    console.log(`Processing ${questionsToProcess.length} questions (dry run: ${dryRun})`);

    for (let i = 0; i < questionsToProcess.length; i++) {
      const question = questionsToProcess[i];
      console.log(`[${i + 1}/${questionsToProcess.length}] Validating question ${question.id}...`);

      try {
        const result = await this.validateQuestionWithVoting(question);
        results.push(result);

        if (result.action === 'keep') {
          goodItems.push(question);
        } else {
          badItems.push({ ...question, ...result });
        }

        // Save progress every 10 items
        if ((i + 1) % 10 === 0) {
          const progress: Progress = {
            lastProcessedId: question.id,
            processedCount: i + 1,
            startTime: new Date().toISOString(),
            estimatedCompletion: new Date(Date.now() + ((questionsToProcess.length - i - 1) * 2000)).toISOString()
          };

          if (!dryRun) {
            fs.writeFileSync(
              path.join(process.cwd(), 'out', 'progress.json'),
              JSON.stringify(progress, null, 2)
            );
          }

          this.saveCache();
          console.log(`Progress: ${i + 1}/${questionsToProcess.length} completed`);
        }

      } catch (error) {
        console.error(`Failed to validate question ${question.id}:`, error);
        const errorResult: ValidationResult = {
          id: question.id,
          model_answer: '',
          model_confidence: 0,
          agree: false,
          action: 'exclude',
          reason: `processing error: ${error}`,
          tokens_in: 0,
          tokens_out: 0,
          latency_ms: 0
        };
        results.push(errorResult);
        badItems.push({ ...question, ...errorResult });
      }
    }

    // Calculate summary statistics
    const processed = results.length;
    const kept = results.filter(r => r.action === 'keep').length;
    const excluded = processed - kept;
    const agreementRate = processed > 0 ? kept / processed : 0;
    const totalTokensUsed = results.reduce((sum, r) => sum + r.tokens_in + r.tokens_out, 0);
    const totalCost = totalTokensUsed * 0.00015 / 1000; // Rough estimate for gpt-4o-mini

    // Top exclusion reasons
    const exclusionReasons = badItems.reduce((acc, item) => {
      acc[item.reason] = (acc[item.reason] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const topExclusionReasons = Object.entries(exclusionReasons)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([reason, count]) => ({ reason, count }));

    // Breakdown by subject and difficulty
    const bySubject = questions.reduce((acc, q) => {
      const result = results.find(r => r.id === q.id);
      if (!result) return acc;
      
      if (!acc[q.subject]) acc[q.subject] = { processed: 0, kept: 0, excluded: 0 };
      acc[q.subject].processed++;
      if (result.action === 'keep') acc[q.subject].kept++;
      else acc[q.subject].excluded++;
      return acc;
    }, {} as Record<string, { processed: number; kept: number; excluded: number }>);

    const byDifficulty = questions.reduce((acc, q) => {
      const result = results.find(r => r.id === q.id);
      if (!result) return acc;
      
      if (!acc[q.difficulty]) acc[q.difficulty] = { processed: 0, kept: 0, excluded: 0 };
      acc[q.difficulty].processed++;
      if (result.action === 'keep') acc[q.difficulty].kept++;
      else acc[q.difficulty].excluded++;
      return acc;
    }, {} as Record<string, { processed: number; kept: number; excluded: number }>);

    // Write outputs if not dry run
    if (!dryRun) {
      const outDir = path.join(process.cwd(), 'out');
      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
      }

      // Write good items
      const goodItemsOutput = goodItems.map(item => JSON.stringify(item)).join('\n');
      fs.writeFileSync(path.join(outDir, 'good_items.jsonl'), goodItemsOutput);

      // Write bad items
      const badItemsOutput = badItems.map(item => JSON.stringify(item)).join('\n');
      fs.writeFileSync(path.join(outDir, 'bad_items.jsonl'), badItemsOutput);

      // Write bad items review CSV
      const csvHeader = 'id,subject,topic,difficulty,correct_letter,model_answer,confidence,reason,stem,choiceA,choiceB,choiceC,choiceD\n';
      const csvRows = badItems.map(item => [
        item.id,
        item.subject,
        item.topic,
        item.difficulty,
        item.correct_letter,
        item.model_answer,
        item.model_confidence,
        item.reason,
        `"${item.stem.replace(/"/g, '""')}"`,
        `"${item.choiceA.replace(/"/g, '""')}"`,
        `"${item.choiceB.replace(/"/g, '""')}"`,
        `"${item.choiceC.replace(/"/g, '""')}"`,
        `"${item.choiceD.replace(/"/g, '""')}"`
      ].join(','));
      
      fs.writeFileSync(path.join(outDir, 'bad_items_review.csv'), csvHeader + csvRows.join('\n'));

      // Write summary
      const summaryText = `SAT Question Validation Summary
Generated: ${new Date().toISOString()}

Overview:
- Total processed: ${processed}
- Questions kept: ${kept} (${(agreementRate * 100).toFixed(2)}%)
- Questions excluded: ${excluded} (${((1 - agreementRate) * 100).toFixed(2)}%)
- Total tokens used: ${totalTokensUsed.toLocaleString()}
- Estimated cost: $${totalCost.toFixed(4)}

Top Exclusion Reasons:
${topExclusionReasons.map(r => `- ${r.reason}: ${r.count}`).join('\n')}

By Subject:
${Object.entries(bySubject).map(([subject, stats]) => 
  `- ${subject}: ${stats.kept}/${stats.processed} kept (${((stats.kept/stats.processed)*100).toFixed(1)}%)`
).join('\n')}

By Difficulty:
${Object.entries(byDifficulty).map(([difficulty, stats]) => 
  `- ${difficulty}: ${stats.kept}/${stats.processed} kept (${((stats.kept/stats.processed)*100).toFixed(1)}%)`
).join('\n')}
`;
      
      fs.writeFileSync(path.join(outDir, 'summary.txt'), summaryText);
      
      console.log('\nValidation complete. Results written to /out directory.');
    }

    this.saveCache();

    return {
      summary: {
        processed,
        kept,
        excluded,
        agreementRate,
        totalTokensUsed,
        totalCost,
        topExclusionReasons,
        bySubject,
        byDifficulty
      },
      results
    };
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  
  if (!command) {
    console.log(`
SAT Question Validator

Usage:
  npm run validate:dry            - Run 200 random items in dry mode
  npm run validate:all            - Full dataset in commit mode  
  npm run validate:file <path>    - Use a custom file
  npm run validate:sample <n>     - Sample n items, commit mode
  npm run validate:resume         - Resume last run
`);
    process.exit(1);
  }

  // Load configuration
  let config: ValidatorConfig;
  try {
    const configPath = path.join(process.cwd(), 'config', 'limits.json');
    const limits = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    
    config = {
      limits,
      openaiApiKey: process.env.OPENAI_API_KEY!
    };
    
    if (!config.openaiApiKey) {
      console.error('OPENAI_API_KEY environment variable is required');
      process.exit(1);
    }
  } catch (error) {
    console.error('Failed to load configuration. Please create config/limits.json with your Tier 3 limits.');
    process.exit(1);
  }

  const validator = new SATValidator(config);

  // Load questions from database
  console.log('Loading questions from database...');
  
  // Import database connection
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq } = await import('drizzle-orm');
  
  const dbQuestions = await db.select().from(items)
    .where(eq(items.section, 'math'))
    .limit(10000); // Reasonable limit for validation
  
  const questions: Question[] = dbQuestions.map(item => ({
    id: item.id,
    subject: item.section || 'unknown',
    topic: item.subskill || 'unknown', 
    difficulty: item.levelTag ? `level_${item.levelTag}` : 'unknown',
    stem: item.stemHtml || item.stemTex || '',
    choiceA: item.choiceA || '',
    choiceB: item.choiceB || '',
    choiceC: item.choiceC || '',
    choiceD: item.choiceD || '',
    correct_letter: (item.correctChoice || 'A') as 'A' | 'B' | 'C' | 'D',
    explanation: item.explanation
  }));

  console.log(`Loaded ${questions.length} questions from database`);

  let questionsToValidate = questions;
  let dryRun = false;
  let resumeFromId: string | undefined;

  // Handle different commands
  switch (command) {
    case 'dry':
      dryRun = true;
      questionsToValidate = questions.sort(() => Math.random() - 0.5).slice(0, 200);
      console.log('Running in dry mode with 200 random questions');
      break;
      
    case 'all':
      console.log('Running full validation in commit mode');
      break;
      
    case 'sample':
      const sampleSize = parseInt(args[1]) || 100;
      questionsToValidate = questions.sort(() => Math.random() - 0.5).slice(0, sampleSize);
      console.log(`Sampling ${sampleSize} questions in commit mode`);
      break;
      
    case 'resume':
      try {
        const progressPath = path.join(process.cwd(), 'out', 'progress.json');
        const progress: Progress = JSON.parse(fs.readFileSync(progressPath, 'utf-8'));
        resumeFromId = progress.lastProcessedId;
        console.log(`Resuming from question ${resumeFromId}`);
      } catch (error) {
        console.error('No valid progress file found. Starting from beginning.');
      }
      break;
      
    case 'file':
      console.error('Custom file validation not yet implemented');
      process.exit(1);
      
    default:
      console.error(`Unknown command: ${command}`);
      process.exit(1);
  }

  // Run validation
  try {
    const results = await validator.validateDataset(questionsToValidate, dryRun, resumeFromId);
    
    console.log('\n=== Validation Summary ===');
    console.log(`Processed: ${results.summary.processed}`);
    console.log(`Kept: ${results.summary.kept} (${(results.summary.agreementRate * 100).toFixed(2)}%)`);
    console.log(`Excluded: ${results.summary.excluded} (${((1 - results.summary.agreementRate) * 100).toFixed(2)}%)`);
    console.log(`Total tokens: ${results.summary.totalTokensUsed.toLocaleString()}`);
    console.log(`Estimated cost: $${results.summary.totalCost.toFixed(4)}`);
    
    if (results.summary.topExclusionReasons.length > 0) {
      console.log('\nTop exclusion reasons:');
      results.summary.topExclusionReasons.slice(0, 5).forEach(reason => {
        console.log(`- ${reason.reason}: ${reason.count}`);
      });
    }
    
  } catch (error) {
    console.error('Validation failed:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT. Saving progress and exiting...');
  process.exit(0);
});

// Run main if this is the entry point
const isMain = import.meta.url === `file://${process.argv[1]}` || 
              process.argv[1]?.endsWith('scripts/question-validator.ts');

if (isMain) {
  main().catch(console.error);
}

export { SATValidator, type Question, type ValidationResult };
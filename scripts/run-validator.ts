#!/usr/bin/env tsx

// Quick validation runner for testing with just a few questions
import { SATValidator } from './question-validator.js';

async function quickTest() {
  // Mock config with safe rate limits
  const config = {
    limits: {
      'gpt-4o-mini': {
        RPM: 500,
        TPM: 200000
      }
    },
    openaiApiKey: process.env.OPENAI_API_KEY!
  };

  if (!config.openaiApiKey) {
    console.error('OPENAI_API_KEY environment variable is required');
    process.exit(1);
  }

  // Load just 3 questions from database for testing
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  
  const dbQuestions = await db.select().from(items).limit(3);
  
  const questions = dbQuestions.map(item => ({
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

  console.log(`Testing validator with ${questions.length} questions`);

  const validator = new SATValidator(config);
  const results = await validator.validateDataset(questions, true); // Dry run

  console.log('\n=== Quick Test Results ===');
  console.log(`Processed: ${results.summary.processed}`);
  console.log(`Agreement rate: ${(results.summary.agreementRate * 100).toFixed(2)}%`);
  console.log(`Tokens used: ${results.summary.totalTokensUsed}`);
  console.log(`Cost estimate: $${results.summary.totalCost.toFixed(6)}`);

  if (results.summary.topExclusionReasons.length > 0) {
    console.log('Exclusion reasons:');
    results.summary.topExclusionReasons.forEach(reason => {
      console.log(`- ${reason.reason}: ${reason.count}`);
    });
  }

  console.log('\nDetailed results:');
  results.results.forEach(result => {
    console.log(`- Question ${result.id}: ${result.action} (${result.reason})`);
    console.log(`  Model answer: ${result.model_answer}, Confidence: ${result.model_confidence}`);
  });
}

quickTest().catch(console.error);
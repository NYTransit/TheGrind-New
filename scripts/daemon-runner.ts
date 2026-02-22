#!/usr/bin/env tsx

import { spawn } from 'child_process';

function startDaemon(scriptName: string, logName: string) {
  const child = spawn('tsx', [scriptName], {
    detached: true,
    stdio: ['ignore', 'ignore', 'ignore']
  });
  
  child.unref();
  console.log(`Started ${scriptName} as PID ${child.pid}`);
  return child.pid;
}

// Start all three processes
const mathPid = startDaemon('scripts/batch-math-classifier.ts', 'math-batch.log');
const englishPid = startDaemon('scripts/batch-english-classifier.ts', 'english-batch.log'); 
const answerPid = startDaemon('scripts/batch-answer-validator.ts', 'answer-validation.log');

console.log(`\nAll processes started:`);
console.log(`Math: ${mathPid}, English: ${englishPid}, Answer: ${answerPid}`);
console.log(`Monitor progress via database queries`);

process.exit(0);
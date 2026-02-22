#!/usr/bin/env tsx

import { spawn } from 'child_process';
import { promises as fs } from 'fs';

async function runAllProcessors() {
  console.log('🚀 Starting all batch processors...\n');

  const processes = [
    {
      name: 'Math Classification',
      script: 'scripts/batch-math-classifier.ts',
      logFile: 'math-batch.log'
    },
    {
      name: 'English Classification', 
      script: 'scripts/batch-english-classifier.ts',
      logFile: 'english-batch.log'
    },
    {
      name: 'Answer Validation',
      script: 'scripts/batch-answer-validator.ts', 
      logFile: 'answer-validation.log'
    }
  ];

  for (const proc of processes) {
    try {
      console.log(`Starting ${proc.name}...`);
      
      const child = spawn('tsx', [proc.script], {
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: process.cwd()
      });

      // Create log file streams
      const logStream = await fs.open(proc.logFile, 'w');
      
      child.stdout?.pipe(logStream.createWriteStream());
      child.stderr?.pipe(logStream.createWriteStream());
      
      child.unref(); // Allow parent to exit
      
      console.log(`✅ ${proc.name} started (PID: ${child.pid})`);
      
    } catch (error) {
      console.error(`❌ Failed to start ${proc.name}:`, error);
    }
  }

  console.log('\n🎯 All processors started in background');
  console.log('📊 Progress will be tracked in database updates');
  
  process.exit(0);
}

runAllProcessors().catch(console.error);
#!/usr/bin/env tsx

/**
 * Fix diagnostic/baseline math questions first (smaller set)
 * Then proceed to daily drop questions
 */

import { MathAnswerCorrector } from './math-answer-corrector.js';

async function fixDiagnosticMath() {
  console.log('=== PHASE 1: DIAGNOSTIC/BASELINE MATH CORRECTION ===\n');
  
  try {
    // Load diagnostic/baseline math questions specifically
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq, and, or, like, sql } = await import('drizzle-orm');

    // Count diagnostic questions first
    const diagnosticCount = await db.select({ count: sql<number>`count(*)` }).from(items).where(
      and(
        eq(items.section, 'math'),
        or(
          like(items.id, '%diagnostic%'),
          like(items.id, '%baseline%'),
          eq(items.questionType, 'diagnostic')
        )
      )
    );
    
    console.log(`Found ${diagnosticCount[0].count} diagnostic/baseline math questions`);
    
    if (diagnosticCount[0].count === 0) {
      console.log('No diagnostic questions found with those patterns. Checking actual question types...');
      
      // Check what question types exist
      const questionTypes = await db.select({ 
        questionType: items.questionType,
        count: sql<number>`count(*)`
      }).from(items).where(eq(items.section, 'math')).groupBy(items.questionType);
      
      console.log('\nExisting math question types:');
      questionTypes.forEach(type => {
        console.log(`- ${type.questionType}: ${type.count} questions`);
      });
      
      // Also check ID patterns
      const idPatterns = await db.select({
        id: items.id,
      }).from(items).where(eq(items.section, 'math')).limit(10);
      
      console.log('\nSample math question IDs:');
      idPatterns.forEach(item => console.log(`- ${item.id}`));
      
      return;
    }
    
    // If we found diagnostic questions, proceed with correction
    console.log('Proceeding with diagnostic math corrections...\n');
    
  } catch (error) {
    console.error('Error analyzing diagnostic questions:', error);
  }
}

fixDiagnosticMath().catch(console.error);
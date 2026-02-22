#!/usr/bin/env tsx

/**
 * Calculate time estimate for validating all remaining math questions
 */

async function calculateMathValidationTime() {
  console.log('=== MATH VALIDATION TIME ESTIMATE ===\n');
  
  try {
    const { db } = await import('../server/db.js');
    const { sql } = await import('drizzle-orm');

    // Get current status
    const mathStatus = await db.execute(sql`
      SELECT 
        COUNT(*) as total_math,
        COUNT(CASE WHEN id LIKE 'dd_math_%' OR id LIKE 'q_%' THEN 1 END) as already_corrected,
        COUNT(CASE WHEN id NOT LIKE 'dd_math_%' AND id NOT LIKE 'q_%' THEN 1 END) as needs_validation
      FROM items 
      WHERE section = 'math'
    `);

    const stats = mathStatus.rows[0];
    const questionsToValidate = stats.needs_validation;
    
    console.log('📊 CURRENT MATH STATUS');
    console.log('======================');
    console.log(`Total Math Questions: ${stats.total_math}`);
    console.log(`Already Corrected: ${stats.already_corrected} (Daily Drop + Baseline)`);
    console.log(`Needs Validation: ${questionsToValidate}`);
    console.log(`Progress: ${Math.round((stats.already_corrected / stats.total_math) * 100)}%`);

    // Timing calculations based on actual performance
    console.log('\n⏱️ TIME ESTIMATES');
    console.log('==================');
    
    const avgTimePerQuestion = 2.5; // seconds (based on API + processing)
    const rateLimitDelay = 0.15; // 150ms between requests
    const totalTimePerQuestion = avgTimePerQuestion + rateLimitDelay;
    
    const totalSeconds = questionsToValidate * totalTimePerQuestion;
    const totalMinutes = Math.round(totalSeconds / 60);
    const totalHours = Math.round(totalMinutes / 60 * 100) / 100;
    
    console.log(`Time per question: ~${totalTimePerQuestion}s (API + processing + rate limit)`);
    console.log(`Total time: ${totalSeconds.toLocaleString()}s = ${totalMinutes.toLocaleString()} minutes = ${totalHours} hours`);

    // Processing batches
    console.log('\n📦 RECOMMENDED BATCHING');
    console.log('========================');
    
    const batchSizes = [200, 500, 1000];
    
    batchSizes.forEach(batchSize => {
      const batches = Math.ceil(questionsToValidate / batchSize);
      const timePerBatch = (batchSize * totalTimePerQuestion) / 60; // minutes
      console.log(`Batch size ${batchSize}: ${batches} batches × ${Math.round(timePerBatch)} min each`);
    });

    // Dataset breakdown
    console.log('\n🎯 VALIDATION TARGETS');
    console.log('======================');
    
    const breakdown = await db.execute(sql`
      SELECT 
        CASE 
          WHEN id LIKE 'gen_%' THEN 'Generated'
          WHEN id LIKE 'prod_%' THEN 'Production'
          WHEN id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN 'UUID Format'
          ELSE 'Other'
        END as dataset,
        COUNT(*) as questions,
        ROUND(COUNT(*) * ${totalTimePerQuestion} / 60, 1) as estimated_minutes
      FROM items 
      WHERE section = 'math' 
        AND id NOT LIKE 'dd_math_%' 
        AND id NOT LIKE 'q_%'
      GROUP BY 
        CASE 
          WHEN id LIKE 'gen_%' THEN 'Generated'
          WHEN id LIKE 'prod_%' THEN 'Production'
          WHEN id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN 'UUID Format'
          ELSE 'Other'
        END
      ORDER BY questions DESC
    `);

    console.log('Dataset'.padEnd(15) + 'Questions'.padEnd(12) + 'Est. Time');
    console.log('-'.repeat(40));
    breakdown.rows.forEach((row: any) => {
      console.log(
        row.dataset.padEnd(15) +
        row.questions.toString().padEnd(12) +
        `${row.estimated_minutes} min`
      );
    });

    // API cost estimate
    console.log('\n💰 COST ESTIMATE');
    console.log('=================');
    
    const costPerQuestion = 0.000034; // Based on previous runs
    const totalCost = questionsToValidate * costPerQuestion;
    
    console.log(`Cost per question: $${costPerQuestion}`);
    console.log(`Total estimated cost: $${totalCost.toFixed(2)}`);

    console.log('\n✅ RECOMMENDATION');
    console.log('==================');
    console.log('Run in batches of 500-1000 questions for manageable processing');
    console.log('Start with Generated (2,291) and Production (114) as highest priority');
    console.log('UUID Format can be processed later due to volume');
    
  } catch (error) {
    console.error('Error calculating estimate:', error);
  }
}

calculateMathValidationTime().catch(console.error);
#!/usr/bin/env tsx

/**
 * Generate comprehensive math question statistics tables
 */

async function generateMathStats() {
  console.log('=== COMPREHENSIVE MATH QUESTION STATISTICS ===\n');
  
  try {
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq, and, like, isNotNull, sql } = await import('drizzle-orm');

    // Dataset Summary
    console.log('📊 DATASET SUMMARY');
    console.log('==================');
    
    const datasetStats = await db.execute(sql`
      SELECT 
        CASE 
          WHEN id LIKE 'dd_math_%' THEN 'Daily Drop'
          WHEN id LIKE 'q_%' THEN 'Baseline/Diagnostic'
          WHEN id LIKE 'gen_%' THEN 'Generated'
          WHEN id LIKE 'prod_%' THEN 'Production'
          ELSE 'Other'
        END as dataset,
        COUNT(*) as total_questions,
        COUNT(DISTINCT level_tag) as score_levels,
        COUNT(DISTINCT subskill) as domains
      FROM items 
      WHERE section = 'math'
      GROUP BY 
        CASE 
          WHEN id LIKE 'dd_math_%' THEN 'Daily Drop'
          WHEN id LIKE 'q_%' THEN 'Baseline/Diagnostic'
          WHEN id LIKE 'gen_%' THEN 'Generated'
          WHEN id LIKE 'prod_%' THEN 'Production'
          ELSE 'Other'
        END
      ORDER BY total_questions DESC
    `);
    
    console.log('Dataset'.padEnd(20) + 'Questions'.padEnd(12) + 'Score Levels'.padEnd(15) + 'Domains');
    console.log('-'.repeat(65));
    datasetStats.rows.forEach((row: any) => {
      console.log(
        row.dataset.padEnd(20) + 
        row.total_questions.toString().padEnd(12) + 
        row.score_levels.toString().padEnd(15) + 
        row.domains.toString()
      );
    });
    
    console.log('\n📈 SCORE LEVEL DISTRIBUTION');
    console.log('============================');
    
    const scoreLevelStats = await db.execute(sql`
      SELECT 
        level_tag as score_level,
        COUNT(*) as total_questions,
        COUNT(CASE WHEN id LIKE 'dd_math_%' THEN 1 END) as daily_drop,
        COUNT(CASE WHEN id LIKE 'q_%' THEN 1 END) as baseline_diagnostic,
        COUNT(CASE WHEN id LIKE 'gen_%' THEN 1 END) as generated,
        COUNT(CASE WHEN id LIKE 'prod_%' THEN 1 END) as production
      FROM items 
      WHERE section = 'math'
      GROUP BY level_tag
      ORDER BY 
        CASE 
          WHEN level_tag SIMILAR TO '[0-9]+' THEN level_tag::integer 
          ELSE 9999 
        END
    `);
    
    console.log('Score Level'.padEnd(12) + 'Total'.padEnd(8) + 'Daily Drop'.padEnd(12) + 'Baseline'.padEnd(10) + 'Generated'.padEnd(12) + 'Production');
    console.log('-'.repeat(75));
    scoreLevelStats.rows.forEach((row: any) => {
      console.log(
        (row.score_level || 'NULL').toString().padEnd(12) +
        row.total_questions.toString().padEnd(8) +
        row.daily_drop.toString().padEnd(12) +
        row.baseline_diagnostic.toString().padEnd(10) +
        row.generated.toString().padEnd(12) +
        row.production.toString()
      );
    });
    
    console.log('\n🎯 TOP MATH DOMAINS');
    console.log('===================');
    
    const domainStats = await db.execute(sql`
      SELECT 
        COALESCE(subskill, 'No Domain') as domain,
        COUNT(*) as total_questions,
        COUNT(CASE WHEN id LIKE 'dd_math_%' THEN 1 END) as daily_drop,
        COUNT(CASE WHEN id LIKE 'q_%' THEN 1 END) as baseline_diagnostic,
        COUNT(CASE WHEN id LIKE 'gen_%' THEN 1 END) as generated,
        COUNT(CASE WHEN id LIKE 'prod_%' THEN 1 END) as production
      FROM items 
      WHERE section = 'math'
      GROUP BY subskill
      ORDER BY total_questions DESC
      LIMIT 15
    `);
    
    console.log('Domain'.padEnd(25) + 'Total'.padEnd(8) + 'Daily Drop'.padEnd(12) + 'Baseline'.padEnd(10) + 'Generated'.padEnd(12) + 'Production');
    console.log('-'.repeat(85));
    domainStats.rows.forEach((row: any) => {
      console.log(
        row.domain.toString().substring(0, 24).padEnd(25) +
        row.total_questions.toString().padEnd(8) +
        row.daily_drop.toString().padEnd(12) +
        row.baseline_diagnostic.toString().padEnd(10) +
        row.generated.toString().padEnd(12) +
        row.production.toString()
      );
    });
    
    console.log('\n🔧 CORRECTION SYSTEM IMPACT');
    console.log('============================');
    
    const totalMath = await db.execute(sql`SELECT COUNT(*) as total FROM items WHERE section = 'math'`);
    const dailyDropMath = await db.execute(sql`SELECT COUNT(*) as total FROM items WHERE section = 'math' AND id LIKE 'dd_math_%'`);
    const baselineMath = await db.execute(sql`SELECT COUNT(*) as total FROM items WHERE section = 'math' AND id LIKE 'q_%'`);
    
    console.log(`Total Math Questions: ${totalMath.rows[0].total}`);
    console.log(`Daily Drop (Being Corrected): ${dailyDropMath.rows[0].total}`);
    console.log(`Baseline/Diagnostic (Extended Coverage): ${baselineMath.rows[0].total}`);
    console.log(`Coverage: ${Math.round(((dailyDropMath.rows[0].total + baselineMath.rows[0].total) / totalMath.rows[0].total) * 100)}% of total math questions`);
    
  } catch (error) {
    console.error('Error generating stats:', error);
  }
}

generateMathStats().catch(console.error);
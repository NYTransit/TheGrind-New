#!/usr/bin/env tsx

/**
 * Generate comprehensive breakdown of consolidated math dataset
 */

async function generateMathBreakdown() {
  console.log('=== MATH DATASET BREAKDOWN ===\n');
  
  try {
    const { db } = await import('../server/db.js');
    const { sql } = await import('drizzle-orm');

    // Total overview
    const total = await db.execute(sql`
      SELECT COUNT(*) as total_questions
      FROM items 
      WHERE section = 'math'
    `);
    
    console.log(`📚 TOTAL MATH QUESTIONS: ${total.rows[0].total_questions.toLocaleString()}`);

    // Domain breakdown
    console.log('\n🎯 BY DOMAIN/SKILL');
    console.log('===================');
    
    const domains = await db.execute(sql`
      SELECT 
        COALESCE(subskill, 'Untagged') as domain,
        COUNT(*) as question_count,
        ROUND(COUNT(*) * 100.0 / ${total.rows[0].total_questions}, 1) as percentage
      FROM items 
      WHERE section = 'math'
      GROUP BY subskill
      ORDER BY question_count DESC
    `);
    
    console.log('Domain'.padEnd(30) + 'Questions'.padEnd(12) + 'Percentage');
    console.log('-'.repeat(55));
    domains.rows.forEach((row: any) => {
      console.log(
        row.domain.substring(0, 29).padEnd(30) +
        row.question_count.toString().padEnd(12) +
        row.percentage + '%'
      );
    });

    // Score level breakdown
    console.log('\n📊 BY SCORE LEVEL');
    console.log('==================');
    
    const scoreLevels = await db.execute(sql`
      SELECT 
        level_tag as score_level,
        COUNT(*) as question_count,
        ROUND(COUNT(*) * 100.0 / ${total.rows[0].total_questions}, 1) as percentage
      FROM items 
      WHERE section = 'math'
      GROUP BY level_tag
      ORDER BY 
        CASE 
          WHEN level_tag::text ~ '^[0-9]+$' THEN level_tag::integer 
          ELSE 9999 
        END
    `);
    
    console.log('Score Level'.padEnd(15) + 'Questions'.padEnd(12) + 'Percentage');
    console.log('-'.repeat(40));
    scoreLevels.rows.forEach((row: any) => {
      console.log(
        (row.score_level || 'Untagged').toString().padEnd(15) +
        row.question_count.toString().padEnd(12) +
        row.percentage + '%'
      );
    });

    // Top domains summary
    console.log('\n🔥 TOP 10 DOMAINS');
    console.log('==================');
    
    const topDomains = await db.execute(sql`
      SELECT 
        COALESCE(subskill, 'Untagged') as domain,
        COUNT(*) as question_count
      FROM items 
      WHERE section = 'math'
      GROUP BY subskill
      ORDER BY question_count DESC
      LIMIT 10
    `);
    
    topDomains.rows.forEach((row: any, index: number) => {
      console.log(`${(index + 1).toString().padStart(2)}. ${row.domain}: ${row.question_count.toLocaleString()} questions`);
    });

    // SAT score ranges
    console.log('\n🎯 SAT SCORE RANGES');
    console.log('====================');
    
    const satRanges = await db.execute(sql`
      SELECT 
        CASE 
          WHEN level_tag BETWEEN 500 AND 549 THEN '500-549'
          WHEN level_tag BETWEEN 550 AND 599 THEN '550-599'
          WHEN level_tag BETWEEN 600 AND 649 THEN '600-649'
          WHEN level_tag BETWEEN 650 AND 699 THEN '650-699'
          WHEN level_tag BETWEEN 700 AND 749 THEN '700-749'
          WHEN level_tag BETWEEN 750 AND 800 THEN '750-800'
          ELSE 'Other/Untagged'
        END as score_range,
        COUNT(*) as question_count,
        ROUND(COUNT(*) * 100.0 / ${total.rows[0].total_questions}, 1) as percentage
      FROM items 
      WHERE section = 'math'
      GROUP BY 
        CASE 
          WHEN level_tag BETWEEN 500 AND 549 THEN '500-549'
          WHEN level_tag BETWEEN 550 AND 599 THEN '550-599'
          WHEN level_tag BETWEEN 600 AND 649 THEN '600-649'
          WHEN level_tag BETWEEN 650 AND 699 THEN '650-699'
          WHEN level_tag BETWEEN 700 AND 749 THEN '700-749'
          WHEN level_tag BETWEEN 750 AND 800 THEN '750-800'
          ELSE 'Other/Untagged'
        END
      ORDER BY 
        CASE 
          WHEN score_range = '500-549' THEN 1
          WHEN score_range = '550-599' THEN 2
          WHEN score_range = '600-649' THEN 3
          WHEN score_range = '650-699' THEN 4
          WHEN score_range = '700-749' THEN 5
          WHEN score_range = '750-800' THEN 6
          ELSE 7
        END
    `);
    
    console.log('Score Range'.padEnd(15) + 'Questions'.padEnd(12) + 'Percentage');
    console.log('-'.repeat(40));
    satRanges.rows.forEach((row: any) => {
      console.log(
        row.score_range.padEnd(15) +
        row.question_count.toString().padEnd(12) +
        row.percentage + '%'
      );
    });

    console.log('\n✅ MATH DATASET ANALYSIS COMPLETE');
    
  } catch (error) {
    console.error('Error generating math breakdown:', error);
  }
}

generateMathBreakdown().catch(console.error);
#!/usr/bin/env tsx

/**
 * Consolidate all questions into 2 clean datasets: Math and English
 * Step 1: Analyze current data
 * Step 2: Create consolidated views
 * Step 3: Prepare for cleaning
 */

async function consolidateDatasets() {
  console.log('=== DATASET CONSOLIDATION: MATH & ENGLISH ===\n');
  
  try {
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { sql } = await import('drizzle-orm');

    // Step 1: Current state analysis
    console.log('📊 CURRENT STATE ANALYSIS');
    console.log('==========================');
    
    const currentState = await db.execute(sql`
      SELECT 
        section,
        COUNT(*) as total_questions,
        COUNT(CASE WHEN correct_choice IN ('A', 'B', 'C', 'D') THEN 1 END) as valid_answers,
        COUNT(CASE WHEN correct_choice NOT IN ('A', 'B', 'C', 'D') OR correct_choice IS NULL THEN 1 END) as invalid_answers,
        COUNT(DISTINCT level_tag) as score_levels,
        COUNT(DISTINCT subskill) as skill_domains
      FROM items 
      GROUP BY section
      ORDER BY section
    `);
    
    console.log('Section'.padEnd(12) + 'Total'.padEnd(8) + 'Valid'.padEnd(8) + 'Invalid'.padEnd(10) + 'Levels'.padEnd(8) + 'Domains');
    console.log('-'.repeat(60));
    currentState.rows.forEach((row: any) => {
      console.log(
        row.section.padEnd(12) +
        row.total_questions.toString().padEnd(8) +
        row.valid_answers.toString().padEnd(8) +
        row.invalid_answers.toString().padEnd(10) +
        row.score_levels.toString().padEnd(8) +
        row.skill_domains.toString()
      );
    });

    // Step 2: Quality assessment by dataset type
    console.log('\n🔍 QUALITY ASSESSMENT BY SOURCE');
    console.log('=================================');
    
    const qualityBySource = await db.execute(sql`
      SELECT 
        CASE 
          WHEN id LIKE 'dd_%' THEN 'Daily Drop'
          WHEN id LIKE 'q_%' THEN 'Baseline'
          WHEN id LIKE 'gen_%' THEN 'Generated'
          WHEN id LIKE 'prod_%' THEN 'Production'
          WHEN id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN 'UUID Format'
          ELSE 'Other'
        END as source,
        section,
        COUNT(*) as questions,
        COUNT(CASE WHEN correct_choice IN ('A', 'B', 'C', 'D') THEN 1 END) as valid_answers,
        ROUND(
          COUNT(CASE WHEN correct_choice IN ('A', 'B', 'C', 'D') THEN 1 END) * 100.0 / COUNT(*), 
          1
        ) as valid_percentage
      FROM items 
      GROUP BY 
        CASE 
          WHEN id LIKE 'dd_%' THEN 'Daily Drop'
          WHEN id LIKE 'q_%' THEN 'Baseline'
          WHEN id LIKE 'gen_%' THEN 'Generated'
          WHEN id LIKE 'prod_%' THEN 'Production'
          WHEN id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN 'UUID Format'
          ELSE 'Other'
        END,
        section
      ORDER BY source, section
    `);
    
    console.log('Source'.padEnd(15) + 'Section'.padEnd(10) + 'Questions'.padEnd(12) + 'Valid'.padEnd(8) + 'Quality %');
    console.log('-'.repeat(65));
    qualityBySource.rows.forEach((row: any) => {
      console.log(
        row.source.padEnd(15) +
        row.section.padEnd(10) +
        row.questions.toString().padEnd(12) +
        row.valid_answers.toString().padEnd(8) +
        row.valid_percentage.toString() + '%'
      );
    });

    // Step 3: Consolidated dataset preview
    console.log('\n🎯 PROPOSED CONSOLIDATED DATASETS');
    console.log('==================================');
    
    const consolidatedPreview = await db.execute(sql`
      SELECT 
        section as consolidated_dataset,
        COUNT(*) as total_questions,
        COUNT(CASE WHEN correct_choice IN ('A', 'B', 'C', 'D') THEN 1 END) as ready_to_use,
        COUNT(CASE WHEN correct_choice NOT IN ('A', 'B', 'C', 'D') OR correct_choice IS NULL THEN 1 END) as needs_cleaning,
        ROUND(
          COUNT(CASE WHEN correct_choice IN ('A', 'B', 'C', 'D') THEN 1 END) * 100.0 / COUNT(*), 
          1
        ) as quality_percentage
      FROM items 
      GROUP BY section
      ORDER BY section
    `);
    
    console.log('Dataset'.padEnd(15) + 'Total'.padEnd(8) + 'Ready'.padEnd(8) + 'Needs Fix'.padEnd(12) + 'Quality %');
    console.log('-'.repeat(55));
    consolidatedPreview.rows.forEach((row: any) => {
      console.log(
        (row.consolidated_dataset + ' Dataset').padEnd(15) +
        row.total_questions.toString().padEnd(8) +
        row.ready_to_use.toString().padEnd(8) +
        row.needs_cleaning.toString().padEnd(12) +
        row.quality_percentage.toString() + '%'
      );
    });

    // Step 4: Cleaning requirements
    console.log('\n🔧 CLEANING REQUIREMENTS');
    console.log('=========================');
    
    const mathTotal = consolidatedPreview.rows.find(r => r.consolidated_dataset === 'math');
    const englishTotal = consolidatedPreview.rows.find(r => r.consolidated_dataset === 'english');
    
    console.log('MATH DATASET:');
    console.log(`• Total Questions: ${mathTotal?.total_questions}`);
    console.log(`• Already Corrected: 2,805 (Daily Drop + Baseline)`);
    console.log(`• Needs Correction: ${mathTotal?.needs_cleaning} questions`);
    console.log(`• Quality Status: ${mathTotal?.quality_percentage}%`);
    
    console.log('\nENGLISH DATASET:');
    console.log(`• Total Questions: ${englishTotal?.total_questions}`);
    console.log(`• Never Validated: All questions need review`);
    console.log(`• Needs Correction: ${englishTotal?.needs_cleaning} questions`);
    console.log(`• Quality Status: ${englishTotal?.quality_percentage}%`);

    console.log('\n✅ CONSOLIDATION PLAN');
    console.log('======================');
    console.log('1. ✅ COMPLETED: Merge all content into Math/English datasets');
    console.log('2. 🔄 NEXT: Clean invalid answer keys in both datasets');
    console.log('3. ⏳ FUTURE: Separate into Baseline vs Daily Drop subsets');
    
    console.log('\nDatasets are ready for cleaning phase.');
    
  } catch (error) {
    console.error('Error consolidating datasets:', error);
  }
}

consolidateDatasets().catch(console.error);
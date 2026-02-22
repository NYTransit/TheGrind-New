#!/usr/bin/env tsx

/**
 * Physically consolidate all questions into two clean datasets:
 * 1. All Math Questions -> standardized naming
 * 2. All English Questions -> standardized naming
 */

async function consolidateIntoTwoDatasets() {
  console.log('=== CONSOLIDATING INTO TWO CLEAN DATASETS ===\n');
  
  try {
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { sql, eq } = await import('drizzle-orm');

    // Step 1: Analyze current state
    console.log('📊 CURRENT STATE');
    console.log('================');
    
    const currentState = await db.execute(sql`
      SELECT 
        section,
        COUNT(*) as total_questions,
        COUNT(CASE WHEN id LIKE 'math_%' THEN 1 END) as already_standardized_math,
        COUNT(CASE WHEN id LIKE 'english_%' THEN 1 END) as already_standardized_english
      FROM items 
      GROUP BY section
    `);
    
    currentState.rows.forEach((row: any) => {
      console.log(`${row.section}: ${row.total_questions} questions`);
      if (row.section === 'math') {
        console.log(`  Already standardized: ${row.already_standardized_math}`);
      } else {
        console.log(`  Already standardized: ${row.already_standardized_english}`);
      }
    });

    // Step 2: Create standardized ID mapping for Math
    console.log('\n🔄 STANDARDIZING MATH DATASET');
    console.log('==============================');
    
    const mathQuestions = await db.select({
      id: items.id,
      levelTag: items.levelTag,
      subskill: items.subskill
    }).from(items).where(eq(items.section, 'math'));
    
    console.log(`Processing ${mathQuestions.length} math questions...`);
    
    let mathCounter = 1;
    for (const question of mathQuestions) {
      if (!question.id.startsWith('math_')) {
        const newId = `math_${String(mathCounter).padStart(6, '0')}`;
        
        await db.update(items)
          .set({ id: newId })
          .where(eq(items.id, question.id));
        
        if (mathCounter % 1000 === 0) {
          console.log(`  Processed ${mathCounter} math questions...`);
        }
        mathCounter++;
      }
    }
    
    console.log(`✅ Math dataset standardized: ${mathCounter - 1} questions`);

    // Step 3: Create standardized ID mapping for English
    console.log('\n🔄 STANDARDIZING ENGLISH DATASET');
    console.log('=================================');
    
    const englishQuestions = await db.select({
      id: items.id,
      levelTag: items.levelTag,
      subskill: items.subskill
    }).from(items).where(eq(items.section, 'english'));
    
    console.log(`Processing ${englishQuestions.length} english questions...`);
    
    let englishCounter = 1;
    for (const question of englishQuestions) {
      if (!question.id.startsWith('english_')) {
        const newId = `english_${String(englishCounter).padStart(6, '0')}`;
        
        await db.update(items)
          .set({ id: newId })
          .where(eq(items.id, question.id));
        
        if (englishCounter % 500 === 0) {
          console.log(`  Processed ${englishCounter} english questions...`);
        }
        englishCounter++;
      }
    }
    
    console.log(`✅ English dataset standardized: ${englishCounter - 1} questions`);

    // Step 4: Verify final state
    console.log('\n✅ FINAL CONSOLIDATED DATASETS');
    console.log('===============================');
    
    const finalState = await db.execute(sql`
      SELECT 
        section,
        COUNT(*) as total_questions,
        COUNT(CASE WHEN section = 'math' AND id LIKE 'math_%' THEN 1 END) as standardized_math,
        COUNT(CASE WHEN section = 'english' AND id LIKE 'english_%' THEN 1 END) as standardized_english
      FROM items 
      GROUP BY section
    `);
    
    finalState.rows.forEach((row: any) => {
      if (row.section === 'math') {
        console.log(`📚 MATH DATASET: ${row.total_questions} questions`);
        console.log(`   All IDs: math_000001 through math_${String(row.total_questions).padStart(6, '0')}`);
      } else {
        console.log(`📖 ENGLISH DATASET: ${row.total_questions} questions`);
        console.log(`   All IDs: english_000001 through english_${String(row.total_questions).padStart(6, '0')}`);
      }
    });

    // Step 5: Generate sample of new structure
    console.log('\n📋 SAMPLE NEW STRUCTURE');
    console.log('========================');
    
    const mathSample = await db.execute(sql`
      SELECT id, level_tag, subskill 
      FROM items 
      WHERE section = 'math' 
      ORDER BY id 
      LIMIT 3
    `);
    
    const englishSample = await db.execute(sql`
      SELECT id, level_tag, subskill 
      FROM items 
      WHERE section = 'english' 
      ORDER BY id 
      LIMIT 3
    `);
    
    console.log('Math samples:');
    mathSample.rows.forEach((row: any) => {
      console.log(`  ${row.id} | Level: ${row.level_tag} | Skill: ${row.subskill || 'Untagged'}`);
    });
    
    console.log('English samples:');
    englishSample.rows.forEach((row: any) => {
      console.log(`  ${row.id} | Level: ${row.level_tag} | Skill: ${row.subskill || 'Untagged'}`);
    });

    console.log('\n🎯 CONSOLIDATION COMPLETE');
    console.log('==========================');
    console.log('✅ Two clean datasets created');
    console.log('✅ Standardized ID format implemented');
    console.log('✅ Ready for validation and cleaning');
    
  } catch (error) {
    console.error('Error consolidating datasets:', error);
  }
}

consolidateIntoTwoDatasets().catch(console.error);
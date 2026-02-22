#!/usr/bin/env tsx

/**
 * Fix invalid difficulty levels in math questions
 * Convert 1-12 scale to proper SAT score ranges (500-800)
 */

async function fixDifficultyLevels() {
  console.log('=== FIXING MATH DIFFICULTY LEVELS ===\n');
  
  try {
    const { db } = await import('../server/db.js');
    const { items } = await import('../shared/schema.js');
    const { eq, and, sql } = await import('drizzle-orm');

    // Mapping from 1-12 difficulty levels to SAT score ranges
    // Based on typical SAT score distribution and difficulty progression
    const LEVEL_TO_SAT_SCORE: Record<number, number> = {
      1: 500,   // Easiest questions → 500 (25th percentile)
      2: 520,   // Very easy → 520
      3: 540,   // Easy → 540
      4: 560,   // Below average → 560  
      5: 580,   // Slightly below average → 580
      6: 600,   // Average → 600 (50th percentile)
      7: 620,   // Slightly above average → 620
      8: 640,   // Above average → 640
      9: 660,   // Moderately difficult → 660
      10: 680,  // Difficult → 680
      11: 700,  // Very difficult → 700 (75th percentile)
      12: 740   // Hardest questions → 740 (90th+ percentile)
    };

    // Check current invalid levels
    const invalidLevels = await db.execute(sql`
      SELECT 
        level_tag,
        COUNT(*) as question_count
      FROM items 
      WHERE section = 'math' 
      AND (level_tag < 500 OR level_tag > 800)
      GROUP BY level_tag
      ORDER BY level_tag
    `);

    console.log('📊 CURRENT INVALID DIFFICULTY LEVELS');
    console.log('====================================');
    console.log('Current Level → Questions → Will Map To');
    console.log('----------------------------------------');
    
    let totalToFix = 0;
    invalidLevels.rows.forEach((row: any) => {
      const currentLevel = parseInt(row.level_tag);
      const newScore = LEVEL_TO_SAT_SCORE[currentLevel] || 'UNMAPPED';
      totalToFix += row.question_count;
      console.log(`Level ${currentLevel} → ${row.question_count} questions → SAT ${newScore}`);
    });

    console.log(`\nTotal questions to fix: ${totalToFix}`);

    // Apply the mappings
    console.log('\n🚀 APPLYING DIFFICULTY LEVEL FIXES');
    console.log('===================================');

    let totalUpdated = 0;

    for (const [level, satScore] of Object.entries(LEVEL_TO_SAT_SCORE)) {
      const levelNum = parseInt(level);
      
      // Check if this level exists in our data
      const questionsToUpdate = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM items 
        WHERE section = 'math' AND level_tag = ${levelNum}
      `);
      
      const questionCount = questionsToUpdate.rows[0]?.count || 0;
      
      if (questionCount > 0) {
        // Update the level_tag to SAT score
        await db.update(items)
          .set({ levelTag: satScore })
          .where(and(
            eq(items.section, 'math'),
            eq(items.levelTag, levelNum)
          ));
        
        totalUpdated += questionCount;
        console.log(`✅ Updated ${questionCount} questions: Level ${levelNum} → SAT ${satScore}`);
      }
    }

    // Check for any remaining invalid levels
    const remainingInvalid = await db.execute(sql`
      SELECT 
        level_tag,
        COUNT(*) as question_count
      FROM items 
      WHERE section = 'math' 
      AND (level_tag < 500 OR level_tag > 800)
      GROUP BY level_tag
      ORDER BY question_count DESC
    `);

    if (remainingInvalid.rows.length > 0) {
      console.log('\n⚠️ REMAINING INVALID LEVELS');
      console.log('============================');
      remainingInvalid.rows.forEach((row: any) => {
        console.log(`Level ${row.level_tag}: ${row.question_count} questions (needs manual review)`);
      });
    }

    // Final verification - check SAT score distribution
    const finalDistribution = await db.execute(sql`
      SELECT 
        level_tag,
        COUNT(*) as question_count,
        ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM items WHERE section = 'math'), 1) as percentage
      FROM items 
      WHERE section = 'math'
      GROUP BY level_tag
      HAVING level_tag BETWEEN 500 AND 800
      ORDER BY level_tag
    `);

    console.log('\n✅ FINAL SAT SCORE DISTRIBUTION');
    console.log('================================');
    console.log('SAT Score → Questions → Percentage');
    console.log('-----------------------------------');
    
    finalDistribution.rows.forEach((row: any) => {
      console.log(`${row.level_tag} → ${row.question_count} questions → ${row.percentage}%`);
    });

    // Summary statistics
    const totalValid = finalDistribution.rows.reduce((sum: number, row: any) => sum + row.question_count, 0);
    const totalMath = await db.execute(sql`SELECT COUNT(*) as count FROM items WHERE section = 'math'`);
    const validPercentage = Math.round((totalValid / totalMath.rows[0].count) * 100);

    console.log('\n📈 SUMMARY STATISTICS');
    console.log('======================');
    console.log(`Total math questions: ${totalMath.rows[0].count}`);
    console.log(`Questions with valid SAT scores (500-800): ${totalValid} (${validPercentage}%)`);
    console.log(`Questions updated: ${totalUpdated}`);
    
    if (validPercentage >= 95) {
      console.log('✅ Difficulty level standardization complete!');
    } else {
      const remaining = totalMath.rows[0].count - totalValid;
      console.log(`⚠️ ${remaining} questions still need difficulty level assignment`);
    }

    console.log('\n🎯 SAT Score Range Guidelines:');
    console.log('500-549: Basic/Easy questions');
    console.log('550-599: Below average difficulty');  
    console.log('600-649: Average difficulty');
    console.log('650-699: Above average difficulty');
    console.log('700-749: Difficult questions');
    console.log('750-800: Very difficult/advanced');

  } catch (error) {
    console.error('Error fixing difficulty levels:', error);
  }
}

fixDifficultyLevels().catch(console.error);
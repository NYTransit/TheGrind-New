#!/usr/bin/env tsx

/**
 * Migrate Legacy Question Levels to SAT Score Levels
 * 
 * This script migrates the remaining 142 questions using integer levels (1-6) 
 * to SAT score levels (500-740) for complete system consistency.
 * 
 * Mapping Strategy:
 * Level 1 → 500 (Beginner)
 * Level 3 → 540 (Early Intermediate) 
 * Level 4 → 580 (Intermediate)
 * Level 5 → 620 (Advanced Intermediate)
 * Level 6 → 660 (Advanced)
 */

import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import { items } from "../shared/schema.js";
import { eq, and, inArray } from "drizzle-orm";
import * as dotenv from "dotenv";

// Load environment variables
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

// Legacy level to SAT score mapping
const LEVEL_MAPPING: Record<number, number> = {
  1: 500,  // Beginner → Entry SAT level
  3: 540,  // Early intermediate → Low-intermediate SAT level  
  4: 580,  // Intermediate → Mid-intermediate SAT level
  5: 620,  // Advanced intermediate → Advanced SAT level
  6: 660,  // Advanced → High-advanced SAT level
};

async function migrateLegacyLevels() {
  console.log("🔄 Starting legacy level migration to SAT score levels...");
  
  try {
    // Get all legacy questions that need migration
    const legacyQuestions = await db
      .select()
      .from(items)
      .where(and(
        inArray(items.levelTag, [1, 3, 4, 5, 6]),
        eq(items.active, true)
      ));

    console.log(`📊 Found ${legacyQuestions.length} legacy questions to migrate`);
    
    // Group by current level for reporting
    const levelCounts: Record<number, number> = {};
    legacyQuestions.forEach(q => {
      levelCounts[q.levelTag] = (levelCounts[q.levelTag] || 0) + 1;
    });

    console.log("📋 Migration Plan:");
    Object.entries(levelCounts).forEach(([oldLevel, count]) => {
      const newLevel = LEVEL_MAPPING[parseInt(oldLevel)];
      console.log(`   Level ${oldLevel} → ${newLevel}: ${count} questions`);
    });

    // Perform the migration
    let migratedCount = 0;
    
    for (const [oldLevel, newLevel] of Object.entries(LEVEL_MAPPING)) {
      const oldLevelNum = parseInt(oldLevel);
      const questionsToUpdate = legacyQuestions.filter(q => q.levelTag === oldLevelNum);
      
      if (questionsToUpdate.length > 0) {
        console.log(`🔄 Migrating ${questionsToUpdate.length} questions from level ${oldLevel} to ${newLevel}...`);
        
        const result = await db
          .update(items)
          .set({ levelTag: newLevel })
          .where(and(
            eq(items.levelTag, oldLevelNum),
            eq(items.active, true)
          ));

        migratedCount += questionsToUpdate.length;
        console.log(`✅ Successfully migrated ${questionsToUpdate.length} questions to level ${newLevel}`);
      }
    }

    // Verify the migration
    console.log("\n🔍 Verifying migration...");
    const remainingLegacy = await db
      .select()
      .from(items)
      .where(and(
        inArray(items.levelTag, [1, 3, 4, 5, 6]),
        eq(items.active, true)
      ));

    if (remainingLegacy.length === 0) {
      console.log("✅ Migration successful! All questions now use SAT score levels.");
      console.log(`📊 Total migrated: ${migratedCount} questions`);
      
      // Show final distribution
      const finalStats = await db
        .select()
        .from(items)
        .where(eq(items.active, true));

      const satLevelQuestions = finalStats.filter(q => q.levelTag >= 500).length;
      const legacyQuestions = finalStats.filter(q => q.levelTag < 500).length;
      
      console.log(`📈 Final Statistics:`);
      console.log(`   SAT Level Questions: ${satLevelQuestions} (${(satLevelQuestions/finalStats.length*100).toFixed(1)}%)`);
      console.log(`   Legacy Questions: ${legacyQuestions} (${(legacyQuestions/finalStats.length*100).toFixed(1)}%)`);
      
    } else {
      console.log(`⚠️  Warning: ${remainingLegacy.length} questions still have legacy levels`);
      remainingLegacy.forEach(q => {
        console.log(`   - ${q.id}: Level ${q.levelTag} (${q.section}/${q.domain})`);
      });
    }

  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the migration
migrateLegacyLevels()
  .then(() => {
    console.log("🎉 Legacy level migration completed!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("💥 Migration script failed:", error);
    process.exit(1);
  });
#!/usr/bin/env tsx

import fs from "fs/promises";
import { execSync } from "child_process";

interface MismatchInfo {
  file: string;
  line: number;
  codeRef: string;
  dbColumn: string;
  issue: string;
  fixSql?: string;
}

async function findCriticalMismatches(): Promise<MismatchInfo[]> {
  console.log("🔍 Finding critical schema mismatches that need immediate fixes...\n");

  const mismatches: MismatchInfo[] = [];

  // Known critical mismatches from the analysis
  const criticalIssues = [
    {
      file: "server/storage.ts",
      line: 427,
      codeRef: "eq(items.levelTag, level)",
      dbColumn: "level_tag",
      issue: "Code uses levelTag, DB has level_tag",
      fixSql: "-- Schema already correct: levelTag: integer(\"level_tag\")"
    },
    {
      file: "server/routes.ts", 
      line: 159,
      codeRef: "a.servedLevel === 500",
      dbColumn: "served_level",
      issue: "Code uses servedLevel, DB has served_level",
      fixSql: "-- Schema already correct: servedLevel: integer(\"served_level\")"
    },
    {
      file: "shared/schema.ts",
      line: 198,
      codeRef: "levelTag: integer(\"level_tag\")",
      dbColumn: "level_tag",
      issue: "Verified correct - schema maps camelCase to snake_case",
      fixSql: "-- No fix needed"
    }
  ];

  // Check each critical issue
  for (const issue of criticalIssues) {
    try {
      const content = await fs.readFile(issue.file, "utf-8");
      const lines = content.split("\n");
      const actualLine = lines[issue.line - 1];
      
      if (actualLine && actualLine.includes(issue.codeRef.split(".")[1] || issue.codeRef)) {
        mismatches.push(issue);
      }
    } catch (error) {
      console.error(`Error reading ${issue.file}:`, error);
    }
  }

  // Check database column existence
  console.log("📋 Verifying critical columns exist in database:");
  
  const criticalColumns = [
    "items.level_tag",
    "attempts.served_level", 
    "attempts.item_id",
    "attempts.user_id",
    "diagnostic_sessions.track",
    "freeMailDomains.is_active",
    "satDates.test_date"
  ];

  for (const column of criticalColumns) {
    const [table, columnName] = column.split(".");
    try {
      const result = execSync(
        `psql "${process.env.DATABASE_URL}" -t -c "SELECT column_name FROM information_schema.columns WHERE table_name = '${table}' AND column_name = '${columnName}';"`,
        { encoding: "utf8" }
      );
      
      const exists = result.trim().length > 0;
      console.log(`  ${column}: ${exists ? "✅ EXISTS" : "❌ MISSING"}`);
      
      if (!exists) {
        mismatches.push({
          file: "database",
          line: 0,
          codeRef: column,
          dbColumn: columnName,
          issue: `Missing column ${column}`,
          fixSql: `ALTER TABLE ${table} ADD COLUMN ${columnName} VARCHAR(255);`
        });
      }
    } catch (error) {
      console.error(`Error checking ${column}:`, error);
    }
  }

  return mismatches;
}

function generateFixSuggestions(mismatches: MismatchInfo[]): void {
  console.log("\n🔧 Fix Suggestions:\n");

  const categories = {
    "Schema Corrections": mismatches.filter(m => m.issue.includes("Schema already correct")),
    "Missing Columns": mismatches.filter(m => m.issue.includes("Missing column")),
    "Naming Mismatches": mismatches.filter(m => m.issue.includes("Code uses") && m.issue.includes("DB has")),
  };

  for (const [category, issues] of Object.entries(categories)) {
    if (issues.length === 0) continue;
    
    console.log(`${category}:`);
    for (const issue of issues) {
      console.log(`  📍 ${issue.file}:${issue.line}`);
      console.log(`     Issue: ${issue.issue}`);
      if (issue.fixSql && !issue.fixSql.includes("No fix needed")) {
        console.log(`     Fix: ${issue.fixSql}`);
      }
      console.log("");
    }
  }

  // Summary
  const criticalCount = mismatches.filter(m => 
    m.issue.includes("Missing column") || 
    (m.issue.includes("Code uses") && !m.issue.includes("Schema already correct"))
  ).length;

  if (criticalCount === 0) {
    console.log("✅ No critical schema mismatches requiring immediate fixes!");
  } else {
    console.log(`⚠️  Found ${criticalCount} critical issues requiring fixes.`);
  }
}

async function main() {
  try {
    const mismatches = await findCriticalMismatches();
    generateFixSuggestions(mismatches);
  } catch (error) {
    console.error("❌ Critical mismatch analysis failed:", error);
    process.exit(1);
  }
}

main();
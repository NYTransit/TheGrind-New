#!/usr/bin/env tsx

import { schemaValidator } from "../utils/schemaValidator";
import { db } from "../db";
import { sql } from "drizzle-orm";

async function main() {
  console.log("🔧 Checking and fixing database schema...\n");

  try {
    const validation = await schemaValidator.validateAllSchemas();

    if (validation.valid) {
      console.log("✅ Schema is already valid! No fixes needed.");
      process.exit(0);
    }

    console.log("❌ Found schema issues. Applying fixes...\n");

    let fixCount = 0;
    for (const issue of validation.issues) {
      console.log(`Fixing: ${issue.issue}`);
      console.log(`SQL: ${issue.suggestion}`);
      
      try {
        // Extract the SQL command from the suggestion
        const sqlCommand = issue.suggestion.replace(/;$/, '');
        await db.execute(sql.raw(sqlCommand));
        console.log("✅ Fixed successfully\n");
        fixCount++;
      } catch (error) {
        console.log(`❌ Failed to apply fix: ${error}\n`);
      }
    }

    console.log(`🎉 Applied ${fixCount} schema fixes.`);
    
    // Re-validate after fixes
    console.log("\n🔍 Re-validating schema...");
    const revalidation = await schemaValidator.validateAllSchemas();
    
    if (revalidation.valid) {
      console.log("✅ Schema is now valid!");
    } else {
      console.log("❌ Some issues remain:");
      for (const issue of revalidation.issues) {
        console.log(`- ${issue.table}: ${issue.issue}`);
      }
    }

  } catch (error) {
    console.error("❌ Schema fix failed with error:", error);
    process.exit(1);
  }
}

main();
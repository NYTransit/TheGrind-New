#!/usr/bin/env tsx

import { schemaValidator } from "../utils/schemaValidator";

async function main() {
  console.log("🔍 Validating database schema...\n");

  try {
    const validation = await schemaValidator.validateAllSchemas();

    if (validation.valid) {
      console.log("✅ Schema validation passed! All tables have the expected structure.");
      process.exit(0);
    }

    console.log("❌ Schema validation failed! Found the following issues:\n");

    for (const issue of validation.issues) {
      console.log(`Table: ${issue.table}`);
      console.log(`Issue: ${issue.issue}`);
      console.log(`Fix: ${issue.suggestion}`);
      console.log("");
    }

    console.log("🔧 Generating migration script...\n");
    const migrationScript = await schemaValidator.generateMigrationScript();
    console.log(migrationScript);

    process.exit(1);
  } catch (error) {
    console.error("❌ Schema validation failed with error:", error);
    process.exit(1);
  }
}

main();
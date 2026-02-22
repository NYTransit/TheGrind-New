#!/usr/bin/env tsx

import { db } from "../db";
import { sql } from "drizzle-orm";
import fs from "fs/promises";
import path from "path";

interface TableColumn {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: string;
}

interface CodeReference {
  file: string;
  line: number;
  text: string;
  columnName: string;
}

async function findSchemaMismatches() {
  console.log("🔍 Finding schema mismatches between code and database...\n");

  // Get all actual database columns
  const result = await db.execute(sql`
    SELECT table_name, column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position;
  `);
  
  const dbColumns = result.rows as unknown as TableColumn[];
  const dbColumnsByTable: Record<string, Set<string>> = {};
  
  for (const col of dbColumns) {
    if (!dbColumnsByTable[col.table_name]) {
      dbColumnsByTable[col.table_name] = new Set();
    }
    dbColumnsByTable[col.table_name].add(col.column_name);
  }

  console.log("📋 Actual database tables and columns:");
  for (const [tableName, columns] of Object.entries(dbColumnsByTable)) {
    console.log(`  ${tableName}: ${Array.from(columns).sort().join(", ")}`);
  }
  console.log("");

  // Find code references to columns
  const codeReferences = await findCodeReferences();
  
  // Check for mismatches
  const mismatches: Array<{
    table: string;
    column: string;
    references: CodeReference[];
    issue: string;
  }> = [];

  // Group references by potential table and column
  const referencesByColumn: Record<string, CodeReference[]> = {};
  for (const ref of codeReferences) {
    if (!referencesByColumn[ref.columnName]) {
      referencesByColumn[ref.columnName] = [];
    }
    referencesByColumn[ref.columnName].push(ref);
  }

  // Check each referenced column
  for (const [columnName, references] of Object.entries(referencesByColumn)) {
    // Skip obviously non-column references
    if (shouldSkipColumn(columnName)) continue;

    // Try to find this column in any table
    let found = false;
    for (const [tableName, columns] of Object.entries(dbColumnsByTable)) {
      if (columns.has(columnName)) {
        found = true;
        break;
      }
    }

    if (!found) {
      // Check for common naming pattern mismatches
      const possibleMatches = findPossibleMatches(columnName, dbColumns);
      
      mismatches.push({
        table: "unknown",
        column: columnName,
        references,
        issue: possibleMatches.length > 0 
          ? `Column not found. Possible matches: ${possibleMatches.join(", ")}`
          : "Column not found in any table"
      });
    }
  }

  // Report mismatches
  console.log("🚨 Schema Mismatches Found:\n");
  
  if (mismatches.length === 0) {
    console.log("✅ No schema mismatches detected!");
    return;
  }

  for (const mismatch of mismatches.slice(0, 20)) { // Limit output
    console.log(`Column: ${mismatch.column}`);
    console.log(`Issue: ${mismatch.issue}`);
    console.log("References:");
    for (const ref of mismatch.references.slice(0, 3)) {
      console.log(`  ${ref.file}:${ref.line} - ${ref.text.trim()}`);
    }
    if (mismatch.references.length > 3) {
      console.log(`  ... and ${mismatch.references.length - 3} more`);
    }
    console.log("");
  }

  if (mismatches.length > 20) {
    console.log(`... and ${mismatches.length - 20} more mismatches`);
  }
}

async function findCodeReferences(): Promise<CodeReference[]> {
  const references: CodeReference[] = [];
  
  // Read all TypeScript files
  const files = [
    "server/storage.ts",
    "server/routes.ts",
    "server/services/entitlementService.ts",
    "shared/schema.ts",
  ];

  for (const file of files) {
    try {
      const content = await fs.readFile(file, "utf-8");
      const lines = content.split("\n");

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // Look for column references in various patterns
        const patterns = [
          // Drizzle ORM patterns
          /\.(\w+)\s*,?\s*\/\/.*column/gi,
          /eq\([^.]+\.(\w+),/g,
          /where\([^.]+\.(\w+)/g,
          /set\(\s*{\s*(\w+)\s*:/g,
          
          // Object property patterns
          /[\'""](\w+)[\'""]\s*:/g,
          /\.(\w+)\s*=/g,
          
          // SQL patterns
          /(\w+)\s+(?:VARCHAR|INTEGER|BOOLEAN|TIMESTAMP|TEXT|JSONB)/gi,
        ];

        for (const pattern of patterns) {
          let match;
          while ((match = pattern.exec(line)) !== null) {
            const columnName = match[1];
            
            if (!shouldSkipColumn(columnName)) {
              references.push({
                file,
                line: i + 1,
                text: line,
                columnName
              });
            }
          }
        }
      }
    } catch (error) {
      console.error(`Error reading ${file}:`, error);
    }
  }

  return references;
}

function shouldSkipColumn(columnName: string): boolean {
  const skipPatterns = [
    /^[A-Z][a-z]/,  // PascalCase (likely type names)
    /^[a-z]{1,2}$/,  // Very short (likely variables)
    /^\d/,  // Starts with number
    /^(string|number|boolean|object|array|null|undefined)$/i,
    /^(const|let|var|function|class|interface|type|enum)$/i,
    /^(if|else|for|while|return|import|export|default)$/i,
    /^(req|res|next|app|router|middleware|handler)$/i,
    /^(get|post|put|delete|patch|head|options)$/i,
    /^(true|false|null|undefined)$/i,
  ];

  return skipPatterns.some(pattern => pattern.test(columnName)) ||
         columnName.length < 3 ||
         columnName.includes("__");
}

function findPossibleMatches(columnName: string, dbColumns: TableColumn[]): string[] {
  const matches: string[] = [];
  const lowerColumnName = columnName.toLowerCase();
  
  for (const col of dbColumns) {
    const dbColumnName = col.column_name.toLowerCase();
    
    // Check for snake_case vs camelCase mismatches
    const snakeCase = columnName.replace(/[A-Z]/g, (letter, index) => 
      index === 0 ? letter.toLowerCase() : '_' + letter.toLowerCase()
    );
    const camelCase = col.column_name.replace(/_([a-z])/g, (match, letter) => 
      letter.toUpperCase()
    );
    
    if (dbColumnName === snakeCase.toLowerCase() || 
        camelCase.toLowerCase() === lowerColumnName) {
      matches.push(`${col.table_name}.${col.column_name}`);
    }
    
    // Check for partial matches
    if (dbColumnName.includes(lowerColumnName) || 
        lowerColumnName.includes(dbColumnName)) {
      matches.push(`${col.table_name}.${col.column_name} (partial)`);
    }
  }
  
  return matches.slice(0, 3); // Limit matches
}

async function main() {
  try {
    await findSchemaMismatches();
  } catch (error) {
    console.error("❌ Schema mismatch analysis failed:", error);
    process.exit(1);
  }
}

main();
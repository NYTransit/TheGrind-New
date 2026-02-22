#!/usr/bin/env tsx

import { glob } from "glob";
import fs from "fs/promises";
import path from "path";

interface SchemaUsage {
  file: string;
  line: number;
  columnName: string;
  tableName?: string;
  usage: string;
}

async function analyzeCodeSchemaUsage(): Promise<SchemaUsage[]> {
  console.log("🔍 Analyzing code for database schema usage...\n");

  const usages: SchemaUsage[] = [];
  
  // Get all TypeScript files in server and shared directories
  const files = await glob("**/*.{ts,tsx}", {
    cwd: process.cwd(),
    ignore: ["node_modules/**", "test-results/**", "tests/**", "playwright-uat/**"],
  });

  for (const file of files) {
    try {
      const content = await fs.readFile(file, "utf-8");
      const lines = content.split("\n");

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // Look for database column references in various patterns
        const patterns = [
          // Drizzle ORM patterns
          /\.([a-zA-Z_][a-zA-Z0-9_]*)\s*,?\s*\/\/.*column/i,
          /eq\([^,]+\.([a-zA-Z_][a-zA-Z0-9_]*),/g,
          /where\([^,]+\.([a-zA-Z_][a-zA-Z0-9_]*)/g,
          /set\(\s*{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g,
          
          // Direct column name references
          /["']([a-zA-Z_][a-zA-Z0-9_]*)["']\s*:/g,
          /\.([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*/g,
          
          // SQL-like patterns
          /SELECT.*\b([a-zA-Z_][a-zA-Z0-9_]*)\b/gi,
          /INSERT.*\b([a-zA-Z_][a-zA-Z0-9_]*)\b/gi,
          /UPDATE.*\b([a-zA-Z_][a-zA-Z0-9_]*)\b/gi,
          /ALTER TABLE.*ADD COLUMN\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi,
        ];

        for (const pattern of patterns) {
          let match;
          while ((match = pattern.exec(line)) !== null) {
            const columnName = match[1];
            
            // Filter out common non-column words
            if (shouldIgnoreColumn(columnName)) {
              continue;
            }

            usages.push({
              file,
              line: i + 1,
              columnName,
              usage: line.trim(),
            });
          }
        }
      }
    } catch (error) {
      console.error(`Error reading file ${file}:`, error);
    }
  }

  return usages;
}

function shouldIgnoreColumn(columnName: string): boolean {
  const ignoredWords = [
    "string", "number", "boolean", "object", "array", "null", "undefined",
    "true", "false", "console", "error", "log", "info", "warn", "debug",
    "return", "function", "const", "let", "var", "if", "else", "for", "while",
    "import", "export", "default", "class", "interface", "type", "enum",
    "async", "await", "try", "catch", "finally", "throw", "new", "this",
    "req", "res", "next", "app", "router", "middleware", "handler",
    "process", "env", "NODE_ENV", "PORT", "HOST", "DATABASE_URL",
    "length", "push", "pop", "shift", "unshift", "slice", "splice",
    "map", "filter", "reduce", "forEach", "find", "some", "every",
    "json", "status", "send", "redirect", "render", "end",
    "get", "post", "put", "delete", "patch", "head", "options",
    "toString", "valueOf", "hasOwnProperty", "isPrototypeOf",
    "propertyIsEnumerable", "toLocaleString", "constructor",
  ];

  return ignoredWords.includes(columnName.toLowerCase()) || 
         columnName.length < 2 || 
         /^\d/.test(columnName) ||
         columnName.includes("__");
}

function groupByTable(usages: SchemaUsage[]): Record<string, SchemaUsage[]> {
  const grouped: Record<string, SchemaUsage[]> = {};
  
  for (const usage of usages) {
    // Try to infer table name from context
    const tableName = inferTableName(usage);
    const key = tableName || "unknown";
    
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(usage);
  }
  
  return grouped;
}

function inferTableName(usage: SchemaUsage): string | undefined {
  const { file, usage: usageText, columnName } = usage;
  
  // Common table name patterns
  const tablePatterns = [
    /from\s+([a-zA-Z_][a-zA-Z0-9_]*)/i,
    /join\s+([a-zA-Z_][a-zA-Z0-9_]*)/i,
    /update\s+([a-zA-Z_][a-zA-Z0-9_]*)/i,
    /insert\s+into\s+([a-zA-Z_][a-zA-Z0-9_]*)/i,
    /ALTER TABLE\s+([a-zA-Z_][a-zA-Z0-9_]*)/i,
  ];

  for (const pattern of tablePatterns) {
    const match = usageText.match(pattern);
    if (match) {
      return match[1];
    }
  }

  // Infer from common column names
  const columnToTable: Record<string, string> = {
    user_id: "users",
    item_id: "items",
    passage_id: "passages",
    school_id: "schools",
    stripe_customer_id: "users",
    stripe_subscription_id: "users",
    session_id: "refresh_tokens",
    jti: "refresh_tokens",
    trial_ends_at: "entitlements",
    grace_period_until: "entitlements",
    baseline_score: "diagnostic_sessions",
    level_tag: "items",
    correct_choice: "items",
    choice_a: "items",
    choice_b: "items",
    choice_c: "items",
    choice_d: "items",
  };

  return columnToTable[columnName];
}

async function main() {
  try {
    const usages = await analyzeCodeSchemaUsage();
    const groupedUsages = groupByTable(usages);

    console.log("📊 Schema Usage Analysis Results:\n");

    // Get unique columns per table
    for (const [tableName, tableUsages] of Object.entries(groupedUsages)) {
      const uniqueColumns = [...new Set(tableUsages.map(u => u.columnName))].sort();
      
      console.log(`Table: ${tableName}`);
      console.log(`Columns referenced: ${uniqueColumns.join(", ")}`);
      console.log(`Total references: ${tableUsages.length}`);
      console.log("");
    }

    // Show potential schema mismatches
    console.log("🚨 Potential Schema Issues:\n");
    
    const suspiciousColumns = usages.filter(usage => {
      const { columnName } = usage;
      return columnName.includes("_at") || 
             columnName.includes("_id") || 
             columnName.includes("_status") ||
             columnName.includes("_state") ||
             columnName.includes("_score") ||
             columnName.includes("_level");
    });

    const uniqueSuspicious = [...new Set(suspiciousColumns.map(u => u.columnName))].sort();
    
    for (const columnName of uniqueSuspicious) {
      const examples = suspiciousColumns.filter(u => u.columnName === columnName).slice(0, 3);
      console.log(`Column: ${columnName}`);
      for (const example of examples) {
        console.log(`  ${example.file}:${example.line} - ${example.usage}`);
      }
      console.log("");
    }

  } catch (error) {
    console.error("❌ Analysis failed:", error);
    process.exit(1);
  }
}

main();
import { db } from "../db";
import { sql } from "drizzle-orm";

interface ColumnInfo {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

interface SchemaExpectation {
  table: string;
  requiredColumns: {
    name: string;
    type: string;
    nullable?: boolean;
    hasDefault?: boolean;
  }[];
}

// Define expected schema based on our code usage
const SCHEMA_EXPECTATIONS: SchemaExpectation[] = [
  {
    table: "users",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "email", type: "character varying", nullable: true },
      { name: "username", type: "character varying", nullable: true },
      { name: "first_name", type: "character varying", nullable: true },
      { name: "birth_year", type: "integer", nullable: true },
      { name: "school_id", type: "character varying", nullable: true },
      { name: "grade", type: "character varying", nullable: true },
      { name: "planned_sat_date", type: "character varying", nullable: true },
      { name: "taken_sats_before", type: "character varying", nullable: true },
      { name: "registration_ip", type: "character varying", nullable: true },
      { name: "registration_location", type: "character varying", nullable: true },
      { name: "subscription_status", type: "character varying", nullable: true },
      { name: "subscription_plan", type: "character varying", nullable: true },
      { name: "stripe_customer_id", type: "character varying", nullable: true },
      { name: "stripe_subscription_id", type: "character varying", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
      { name: "updated_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "refresh_tokens",
    requiredColumns: [
      { name: "jti", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "session_id", type: "character varying", nullable: false },
      { name: "token", type: "text", nullable: false },
      { name: "expires_at", type: "timestamp without time zone", nullable: false },
      { name: "revoked", type: "boolean", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
      { name: "revoked_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "entitlements",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "state", type: "character varying", nullable: false },
      { name: "period_end", type: "timestamp without time zone", nullable: true },
      { name: "trial_ends_at", type: "timestamp without time zone", nullable: true },
      { name: "grace_period_until", type: "timestamp without time zone", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
      { name: "updated_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "magic_tokens",
    requiredColumns: [
      { name: "token", type: "character varying", nullable: false },
      { name: "email", type: "character varying", nullable: false },
      { name: "user_data", type: "jsonb", nullable: true },
      { name: "expires_at", type: "timestamp without time zone", nullable: false },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "items",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "bank", type: "character varying", nullable: false },
      { name: "section", type: "character varying", nullable: false },
      { name: "domain", type: "character varying", nullable: false },
      { name: "subskill", type: "character varying", nullable: false },
      { name: "level_tag", type: "integer", nullable: false },
      { name: "stem_html", type: "text", nullable: false },
      { name: "passage_html", type: "text", nullable: true },
      { name: "choice_a", type: "text", nullable: false },
      { name: "choice_b", type: "text", nullable: false },
      { name: "choice_c", type: "text", nullable: false },
      { name: "choice_d", type: "text", nullable: false },
      { name: "correct_choice", type: "character varying", nullable: false },
      { name: "explanation_html", type: "text", nullable: true },
      { name: "expected_seconds", type: "integer", nullable: true },
      { name: "calculator_allowed", type: "boolean", nullable: true },
      { name: "active", type: "boolean", nullable: true },
    ]
  },
  {
    table: "attempts",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "item_id", type: "character varying", nullable: false },
      { name: "mode", type: "character varying", nullable: false },
      { name: "track", type: "character varying", nullable: false },
      { name: "served_level", type: "integer", nullable: false },
      { name: "started_at", type: "timestamp without time zone", nullable: false },
      { name: "ended_at", type: "timestamp without time zone", nullable: true },
      { name: "seconds", type: "integer", nullable: true },
      { name: "choice", type: "character varying", nullable: true },
      { name: "correct", type: "boolean", nullable: true },
      { name: "level_after", type: "integer", nullable: true },
    ]
  },
  {
    table: "user_levels",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "track", type: "character varying", nullable: false },
      { name: "level", type: "integer", nullable: false },
      { name: "xp", type: "integer", nullable: true },
      { name: "last_change_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "daily_drops",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "date", type: "timestamp without time zone", nullable: false },
      { name: "item_count", type: "integer", nullable: false },
      { name: "completed", type: "boolean", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "diagnostic_sessions",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "track", type: "character varying", nullable: false },
      { name: "completed", type: "boolean", nullable: true },
      { name: "baseline_score", type: "integer", nullable: true },
      { name: "questions_answered", type: "integer", nullable: true },
      { name: "total_questions", type: "integer", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
      { name: "updated_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "school_domains",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "domain", type: "character varying", nullable: false },
      { name: "school_name", type: "character varying", nullable: true },
      { name: "active", type: "boolean", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
    ]
  },
  {
    table: "entitlement_audit",
    requiredColumns: [
      { name: "id", type: "character varying", nullable: false },
      { name: "user_id", type: "character varying", nullable: false },
      { name: "old_state", type: "character varying", nullable: true },
      { name: "new_state", type: "character varying", nullable: false },
      { name: "reason", type: "character varying", nullable: false },
      { name: "metadata", type: "jsonb", nullable: true },
      { name: "created_at", type: "timestamp without time zone", nullable: true },
    ]
  }
];

export class SchemaValidator {
  async validateAllSchemas(): Promise<{
    valid: boolean;
    issues: Array<{
      table: string;
      issue: string;
      suggestion: string;
    }>;
  }> {
    const issues: Array<{ table: string; issue: string; suggestion: string }> = [];

    for (const expectation of SCHEMA_EXPECTATIONS) {
      const tableIssues = await this.validateTableSchema(expectation);
      issues.push(...tableIssues);
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  private async validateTableSchema(expectation: SchemaExpectation): Promise<Array<{
    table: string;
    issue: string;
    suggestion: string;
  }>> {
    const issues: Array<{ table: string; issue: string; suggestion: string }> = [];

    try {
      // Get actual table schema
      const result = await db.execute(sql`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = ${expectation.table}
        ORDER BY ordinal_position;
      `);

      const actualColumns = result.rows as unknown as ColumnInfo[];
      const actualColumnNames = actualColumns.map(col => col.column_name);

      // Check for missing columns
      for (const requiredCol of expectation.requiredColumns) {
        if (!actualColumnNames.includes(requiredCol.name)) {
          const typeMapping = this.getPostgreSQLType(requiredCol.type);
          const nullable = requiredCol.nullable ? "" : " NOT NULL";
          const defaultClause = requiredCol.hasDefault ? " DEFAULT NULL" : "";
          
          issues.push({
            table: expectation.table,
            issue: `Missing column: ${requiredCol.name}`,
            suggestion: `ALTER TABLE ${expectation.table} ADD COLUMN ${requiredCol.name} ${typeMapping}${nullable}${defaultClause};`
          });
        }
      }

      // Check for type mismatches
      for (const actualCol of actualColumns) {
        const expectedCol = expectation.requiredColumns.find(col => col.name === actualCol.column_name);
        if (expectedCol && !this.typesMatch(actualCol.data_type, expectedCol.type)) {
          issues.push({
            table: expectation.table,
            issue: `Type mismatch for column ${actualCol.column_name}: expected ${expectedCol.type}, got ${actualCol.data_type}`,
            suggestion: `ALTER TABLE ${expectation.table} ALTER COLUMN ${actualCol.column_name} TYPE ${this.getPostgreSQLType(expectedCol.type)};`
          });
        }
      }

    } catch (error) {
      issues.push({
        table: expectation.table,
        issue: `Table does not exist or cannot be accessed`,
        suggestion: `Create table ${expectation.table} with required schema`
      });
    }

    return issues;
  }

  private typesMatch(actualType: string, expectedType: string): boolean {
    // Normalize type names for comparison
    const normalizeType = (type: string) => {
      return type.toLowerCase()
        .replace('character varying', 'varchar')
        .replace('timestamp without time zone', 'timestamp')
        .replace('boolean', 'bool');
    };

    return normalizeType(actualType) === normalizeType(expectedType);
  }

  private getPostgreSQLType(type: string): string {
    const typeMap: Record<string, string> = {
      'character varying': 'VARCHAR(255)',
      'varchar': 'VARCHAR(255)',
      'timestamp without time zone': 'TIMESTAMP',
      'timestamp': 'TIMESTAMP',
      'boolean': 'BOOLEAN',
      'bool': 'BOOLEAN',
      'jsonb': 'JSONB',
      'text': 'TEXT'
    };

    return typeMap[type.toLowerCase()] || type.toUpperCase();
  }

  async generateMigrationScript(): Promise<string> {
    const validation = await this.validateAllSchemas();
    
    if (validation.valid) {
      return "-- Schema is valid, no migrations needed";
    }

    const script = [
      "-- Generated migration script to fix schema issues",
      "-- Run these commands to fix database schema mismatches",
      "",
      ...validation.issues.map(issue => 
        `-- Fix: ${issue.issue}\n${issue.suggestion}`
      ),
      "",
      "-- Migration complete"
    ].join("\n");

    return script;
  }
}

export const schemaValidator = new SchemaValidator();
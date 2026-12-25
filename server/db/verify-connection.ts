// Read-only check. Run with DATABASE_URL supplied by the hosting secret manager.
import { sql } from "drizzle-orm";
import { db, pool } from "../db.js";

try {
  const result = await db.execute(sql`select 1 as ok`);
  if (result.rows[0]?.ok !== 1) throw new Error("Unexpected database response");
  console.log("Database connection verified.");
} catch {
  console.error("Database connection failed. Check the server-side connection configuration.");
  process.exitCode = 1;
} finally {
  await pool.end();
}

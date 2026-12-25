# Supabase setup

Project: https://supabase.com/dashboard/project/svcggxmrydzvlwfdhrdy

The server uses Drizzle with the standard PostgreSQL driver. Configure DATABASE_URL in the deployment host's secret manager using the Supabase Connect dialog. Use the direct connection where IPv6 is supported or the session pooler where needed. Use TLS and keep the database password out of Git and logs.

Run `npx tsx server/db/verify-connection.ts` with DATABASE_URL supplied securely to verify connectivity without modifying data.

The initial SQL has been applied manually to the new Grind Supabase project. Its CREATE statements are safe to repeat for the same schema when migration tracking is initialized. This does not reconcile an incompatible existing schema.

The initial SQL is generated from shared/schema.ts and enables RLS on application tables. It is intended for a new, empty database. No browser-facing policies are granted. Review the schema and test in an isolated environment before applying it. The server requires an appropriately privileged database role. Never expose database credentials or service-role keys to the browser.

For subsequent changes, generate and review Drizzle migrations, then place the reviewed SQL in timestamped files under supabase/migrations for Supabase deployment. Keep one migration deployment mechanism per environment. Do not use db:push against production. The schema migration does not seed questions or transfer production records.

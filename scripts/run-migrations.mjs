// Runs the SQL migration files in supabase/migrations (in order) against a
// Postgres connection string. Usage:
//   node scripts/run-migrations.mjs "postgresql://...:...@...:5432/postgres"
// or set DATABASE_URL in the environment.
//
// The migrations are idempotent, so this is safe to re-run.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, '..', 'supabase', 'migrations');

const connectionString = process.argv[2] || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Missing connection string. Pass it as the first argument.');
  process.exit(1);
}

const files = readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  console.log(`Connected. Running ${files.length} migration(s)...\n`);
  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    process.stdout.write(`-> ${file} ... `);
    await client.query(sql);
    console.log('OK');
  }
  console.log('\nAll migrations applied successfully. ✅');
} catch (err) {
  console.error('\nMigration failed:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}

'use strict';
// `npm run db:migrate`: applies pending SQL migrations to DATABASE_URL (public schema).
const { loadEnv } = require('../config');
const { createPool } = require('./pool');
const { runMigrations } = require('./migrate');

async function main() {
  loadEnv();
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) {
    console.error('DATABASE_URL is not set; nothing to migrate.');
    return 1;
  }
  const { pool, sanitize } = createPool(url, { max: 1 });
  try {
    const applied = await runMigrations(pool);
    console.log(applied.length ? `done: ${applied.length} migration(s) applied` : 'database is up to date');
    return 0;
  } catch (err) {
    console.error('migration failed:', sanitize(err && err.message));
    return 1;
  } finally {
    await pool.end();
  }
}

main().then((code) => process.exit(code));

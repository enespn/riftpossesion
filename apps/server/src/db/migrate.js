'use strict';
// Plain-SQL migration runner. Files `NNN_name.sql` in ./migrations run in order, each in its own
// transaction, and are recorded in `schema_migrations`.
const fsp = require('node:fs/promises');
const path = require('node:path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const SCHEMA_RE = /^[a-z_][a-z0-9_]{0,40}$/;
const LOCK_KEY = 727274;

function assertSchemaName(schema) {
  if (!SCHEMA_RE.test(schema)) throw new Error('Invalid schema name');
  return `"${schema}"`;
}

async function listMigrations(dir = MIGRATIONS_DIR) {
  const files = (await fsp.readdir(dir)).filter((f) => /^\d{3}_[\w-]+\.sql$/.test(f)).sort();
  return files.map((f) => ({ name: f, file: path.join(dir, f) }));
}

// Statements inside a transaction run against `schema` (null = the connection default, i.e. public).
// SET LOCAL stays valid behind transaction-mode poolers, unlike a session-level SET.
async function inTx(pool, schema, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (schema) await client.query(`SET LOCAL search_path TO ${assertSchemaName(schema)}`);
    await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // The connection is already broken; the original error is the useful one.
    }
    throw err;
  } finally {
    client.release();
  }
}

async function runMigrations(pool, { schema = null, dir = MIGRATIONS_DIR, logger = console } = {}) {
  if (schema) {
    assertSchemaName(schema);
    await pool.query(`CREATE SCHEMA IF NOT EXISTS ${assertSchemaName(schema)}`);
  }
  await inTx(pool, schema, (c) =>
    c.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    ),
  );

  const applied = [];
  for (const m of await listMigrations(dir)) {
    const sql = await fsp.readFile(m.file, 'utf8');
    const ran = await inTx(pool, schema, async (c) => {
      const done = await c.query('SELECT 1 FROM schema_migrations WHERE name = $1', [m.name]);
      if (done.rowCount > 0) return false;
      await c.query(sql);
      await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [m.name]);
      return true;
    });
    if (ran) {
      applied.push(m.name);
      logger.log(`applied migration ${m.name}`);
    }
  }
  return applied;
}

// True when every migration file is recorded. Used at startup to fail with a clear message.
async function isSchemaCurrent(pool, { schema = null, dir = MIGRATIONS_DIR } = {}) {
  const prefix = schema ? `${assertSchemaName(schema)}.` : '';
  try {
    const { rows } = await pool.query(`SELECT name FROM ${prefix}schema_migrations`);
    const have = new Set(rows.map((r) => r.name));
    return (await listMigrations(dir)).every((m) => have.has(m.name));
  } catch (err) {
    if (err.code === '42P01' || err.code === '3F000') return false; // undefined_table / invalid_schema_name
    throw err;
  }
}

async function dropSchema(pool, schema) {
  await pool.query(`DROP SCHEMA IF EXISTS ${assertSchemaName(schema)} CASCADE`);
}

module.exports = { runMigrations, isSchemaCurrent, dropSchema, listMigrations, assertSchemaName, MIGRATIONS_DIR };

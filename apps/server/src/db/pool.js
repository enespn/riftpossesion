'use strict';
const { Pool } = require('pg');
const { createSanitizer, describeDbError } = require('./sanitize');

// Small pool: Neon's pooler multiplexes anyway and the free tier has connection limits.
function createPool(databaseUrl, { logger = console, max = 5 } = {}) {
  const sanitize = createSanitizer(databaseUrl);
  const pool = new Pool({
    connectionString: databaseUrl,
    max,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    statement_timeout: 10000,
    application_name: 'rift-server',
  });
  // Idle client errors must never crash the process.
  pool.on('error', (err) =>
    logger.error({ event: 'db_pool_error', err: describeDbError(err, sanitize) }, 'db pool error'),
  );
  return { pool, sanitize };
}

module.exports = { createPool };

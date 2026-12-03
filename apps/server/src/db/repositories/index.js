'use strict';
const { createMemoryRepository } = require('./memory');
const { createPgRepository } = require('./pg');

// DATABASE_URL set -> PostgreSQL; otherwise in-memory (development/tests) with a warning.
function createRepository(config, logger = console) {
  if (config.databaseUrl) {
    return createPgRepository({ databaseUrl: config.databaseUrl, schema: config.dbSchema, logger });
  }
  logger.warn(
    { event: 'storage_memory', forced: config.storage === 'memory' },
    config.storage === 'memory'
      ? 'STORAGE=memory: using in-memory storage (DATABASE_URL ignored). Players and scores are lost on restart.'
      : 'DATABASE_URL is not set: using in-memory storage. Players and scores are lost on restart.',
  );
  return createMemoryRepository();
}

module.exports = { createRepository };

'use strict';
const { loadEnv, buildConfig } = require('./config');

loadEnv();
const config = buildConfig(process.env);

const { createLogger } = require('./logger');
const logger = createLogger(config);
const { createApp } = require('./app');

async function main() {
  if (config.sessionSecretEphemeral) {
    logger.warn(
      { event: 'ephemeral_secret' },
      'SESSION_SECRET is not set: using a random secret. Guest tokens stop working after a restart.',
    );
  }
  const instance = createApp(config, { logger });
  // Fail fast with a clear message when the schema was not migrated (`npm run db:migrate`).
  await instance.repo.assertReady();

  instance.server.listen(config.port, config.host, () => {
    logger.info(
      {
        event: 'listening',
        port: config.port,
        storage: instance.repo.kind,
        storageForced: config.storage === 'memory',
        trustProxy: config.trustProxy,
        graceSeconds: config.reconnectGraceSeconds,
      },
      'Rift Possession server started',
    );
    instance.startBackgroundJobs();
  });

  let stopping = false;
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    try {
      await instance.shutdown();
    } finally {
      process.exit(process.exitCode || 0);
    }
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  // Last resort. A stray rejected promise must not take every running game down; after an uncaught exception
  // the state is unknown, so close daily runs with their score and exit (Render restarts the service).
  process.on('unhandledRejection', (reason) => {
    logger.error({ event: 'unhandled_rejection', err: reason && reason.message }, 'unhandled promise rejection');
  });
  process.on('uncaughtException', (err) => {
    logger.fatal({ event: 'uncaught_exception', err: err && err.message }, 'uncaught exception');
    process.exitCode = 1;
    shutdown();
  });
}

main().catch((err) => {
  // Database errors are already sanitised by the repository; never print the raw error object.
  logger.fatal({ event: 'startup_failed', err: err && err.message }, 'Startup failed');
  // pino-pretty writes from a worker thread: give it a moment to flush before exiting.
  setTimeout(() => process.exit(1), 200);
});

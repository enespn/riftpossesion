'use strict';
// Builds the Express app + Socket.IO server without listening (tests and golden recorders call listen themselves).
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { Server } = require('socket.io');

const engine = require('./engine');
const { RoomManager } = require('./rooms/RoomManager');
const { Matchmaker } = require('./rooms/matchmaker');
const { createTurnTimer } = require('./rooms/turnTimer');
const { createRepository } = require('./db/repositories');
const { createTokenService } = require('./services/tokenService');
const { createPlayerService } = require('./services/playerService');
const { createLeaderboardService } = require('./services/leaderboardService');
const { createDailyService } = require('./services/dailyService');
const { createGameRecorder } = require('./services/gameRecorder');
const { createAnalyticsService } = require('./services/analyticsService');
const { analyticsRouter, adminRouter, createAdminAuth } = require('./http/routes/analytics');
const { createLifecycle } = require('./rooms/lifecycle');
const { createOriginCheck } = require('./http/origin');
const { cspOptions } = require('./http/csp');
const { staticCacheHeaders, noStore, CACHE_CONTROL_REVALIDATE } = require('./http/cache');
const { requestLogger } = require('./http/requestLogger');
const { healthRouter } = require('./http/routes/health');
const { leaderboardRouter } = require('./http/routes/leaderboard');
const { playerRouter, createRequireAuth, createOptionalAuth } = require('./http/routes/player');
const { createPayloads } = require('./socket/payloads');
const { createMembership } = require('./socket/membership');
const { registerSocketHandlers } = require('./socket');
const { createLogger, ensureLogger } = require('./logger');
const { DAILY_SECONDS } = require('./services/dailyService');

function restLimiter({ windowMs, max }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED' },
  });
}

// options: { repo } injects a repository (tests); { logger } replaces the pino logger (tests, scripts).
function createApp(config, options = {}) {
  const logger = options.logger ? ensureLogger(options.logger) : createLogger(config);
  const app = express();
  const server = http.createServer(app);
  const isOriginAllowed = createOriginCheck(config.corsOrigins);

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  // Small buffer: every legitimate client message is tiny.
  const io = new Server(server, {
    cors: { origin: config.corsOrigins, methods: ['GET', 'POST'] },
    maxHttpBufferSize: 16 * 1024,
    // Browser handshakes from origins outside the whitelist are refused (non-browser clients send no Origin).
    allowRequest: (req, callback) => callback(null, isOriginAllowed(req.headers.origin, req.headers.host)),
  });

  const repo = options.repo || createRepository(config, logger);
  const tokens = createTokenService(config.sessionSecret);
  const players = createPlayerService({ repo, tokens });
  const leaderboard = createLeaderboardService({ repo });
  const daily = createDailyService({
    repo,
    leaderboard,
    logger,
    checkpointIntervalMs: config.daily.checkpointIntervalMs,
    staleAfterSeconds: DAILY_SECONDS + config.reconnectGraceSeconds + config.daily.staleExtraSeconds,
  });
  const recorder = createGameRecorder({ repo, daily, logger });
  const analytics = createAnalyticsService({ repo, logger });
  const adminAuth = createAdminAuth(config.adminToken);
  const requireAuth = createRequireAuth({ tokens, players });
  const optionalAuth = createOptionalAuth({ tokens });

  const rooms = new RoomManager({ engine, maxRooms: config.maxRooms });
  const matchmaker = new Matchmaker();
  let lifecycle;
  const timer = createTurnTimer({ io, engine, logger, onDailyExpired: (room) => lifecycle.dailyTimeUp(room) });
  lifecycle = createLifecycle({ io, engine, recorder, timer, logger });
  const payloads = createPayloads(engine);
  const membership = createMembership({ io, config, rooms, timer, lifecycle, daily, payloads, engine, logger });

  // Liveness probe for the host health check / uptime monitors. Never touches the database (unlike /healthz),
  // so frequent probes cannot keep a scale-to-zero Neon compute awake. Mounted before all other middleware.
  app.get('/ping', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  // Strict CSP (no inline script/style, same-origin only). Cross-origin resource policy is relaxed
  // so a separately hosted frontend can load the assets; COEP stays off (nothing needs isolation).
  app.use(
    helmet({
      contentSecurityPolicy: cspOptions(),
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // gzip/br for text responses. socket.io answers /socket.io requests before Express sees them, and WebSocket
  // frames never pass through here, so realtime traffic is untouched.
  app.use(compression());
  app.use(express.static(config.publicDir, { setHeaders: staticCacheHeaders(config.publicDir) }));
  app.use(requestLogger(logger));

  app.use(noStore);
  app.use(healthRouter({ repo }));

  app.use(
    '/api',
    cors({
      origin: (origin, callback) => callback(null, !origin || config.corsOrigins.includes(origin)),
      methods: ['GET', 'POST', 'PATCH'],
      maxAge: 600,
    }),
    (req, res, next) => {
      if (isOriginAllowed(req.headers.origin, req.headers.host)) return next();
      res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
    },
    express.json({ limit: '2kb' }),
  );
  const readLimiter = restLimiter(config.rateLimits.http.read);
  app.use(
    '/api/player',
    playerRouter({
      players,
      requireAuth,
      createLimiter: restLimiter(config.rateLimits.http.createPlayer),
      writeLimiter: restLimiter(config.rateLimits.http.write),
      readLimiter,
    }),
  );
  app.use(
    '/api/leaderboard',
    leaderboardRouter({
      leaderboard,
      getDailyDateKey: engine.getDailyDateKey,
      readLimiter,
      requireAuth,
      optionalAuth,
    }),
  );

  app.use(
    '/api/analytics',
    analyticsRouter({
      analytics,
      adminAuth,
      hitLimiter: restLimiter(config.rateLimits.http.analyticsHit),
    }),
  );
  app.use(
    '/api/admin',
    adminRouter({
      analytics,
      adminAuth,
      failLimiter: rateLimit({
        windowMs: config.rateLimits.http.adminFail.windowMs,
        limit: config.rateLimits.http.adminFail.max,
        skipSuccessfulRequests: true, // only failed (401) attempts count
        skip: (req) => adminAuth.isAdmin(req), // a correct token is never blocked (e.g. admin behind a shared IP)
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: 'RATE_LIMITED' },
      }),
    }),
  );

  // Unknown API routes answer JSON (not Express' default HTML page).
  app.use('/api', (req, res) => res.status(404).json({ error: 'NOT_FOUND' }));

  // SPA fallback: serve index.html for non-API GET requests
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.setHeader('Cache-Control', CACHE_CONTROL_REVALIDATE);
    // /admin (without extension) is the static admin stats page, like Cloudflare Pages' pretty URLs.
    const isAdminPage = req.path === '/admin';
    if (isAdminPage) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(config.publicDir, isAdminPage ? 'admin.html' : 'index.html'));
  });

  // eslint-disable-next-line no-unused-vars -- Express identifies error handlers by their 4-argument signature
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode;
    if (status && status < 500) {
      return res.status(status).json({ error: 'BAD_REQUEST' });
    }
    logger.error({ event: 'http_error', err: err && err.message }, 'HTTP error');
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  });

  registerSocketHandlers(io, {
    io,
    config,
    engine,
    rooms,
    matchmaker,
    timer,
    lifecycle,
    membership,
    payloads,
    tokens,
    players,
    daily,
    recorder,
    logger,
  });

  // Periodic maintenance (not started by createApp: tests and recorders do not want background timers).
  let maintenanceTimer = null;
  function startBackgroundJobs() {
    if (maintenanceTimer) return;
    daily.cleanupStale();
    maintenanceTimer = setInterval(() => daily.cleanupStale(), config.daily.staleCleanupIntervalMs);
    if (maintenanceTimer.unref) maintenanceTimer.unref();
    analytics.start();
  }

  function close() {
    if (maintenanceTimer) clearInterval(maintenanceTimer);
    maintenanceTimer = null;
    rooms.closeAll();
    io.close();
    if (server.listening) server.close();
  }

  // Graceful stop: open daily runs are closed with their current score, pending writes finish, DB pool ends.
  async function shutdown() {
    for (const room of rooms.rooms.values()) if (room.dailyRun) daily.finishRoom(room);
    close();
    await Promise.allSettled([daily.drain(), recorder.drain(), analytics.stop()]);
    await repo.close();
  }

  return {
    app,
    server,
    io,
    rooms,
    matchmaker,
    timer,
    lifecycle,
    membership,
    repo,
    tokens,
    players,
    leaderboard,
    daily,
    recorder,
    analytics,
    logger,
    startBackgroundJobs,
    close,
    shutdown,
  };
}

module.exports = { createApp };

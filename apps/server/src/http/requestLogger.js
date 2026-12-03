'use strict';

// One log line per finished HTTP request: method, path, status, duration. The query string and the
// Authorization header are never logged (tokens and nicknames may travel there).
function requestLogger(logger) {
  return function logRequests(req, res, next) {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number((process.hrtime.bigint() - started) / 1000000n);
      const path = req.originalUrl.split('?')[0].slice(0, 200);
      const fields = { event: 'http', method: req.method, path, status: res.statusCode, ms };
      if (res.statusCode >= 500) logger.error(fields, 'http request');
      else if (path === '/healthz') logger.debug(fields, 'http request');
      else logger.info(fields, 'http request');
    });
    next();
  };
}

module.exports = { requestLogger };

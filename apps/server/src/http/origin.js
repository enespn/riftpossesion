'use strict';

// Browsers always send Origin on cross-origin requests and on WebSocket handshakes.
// Requests without Origin (curl, server-to-server, socket.io-client in Node) are not a browser/CSRF concern.
// Same-host origins (page served by this server) are always fine.
function createOriginCheck(allowedOrigins) {
  const allowed = new Set(allowedOrigins);
  return function isOriginAllowed(origin, host) {
    if (!origin) return true;
    if (allowed.has(origin)) return true;
    if (!host) return false;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  };
}

module.exports = { createOriginCheck };

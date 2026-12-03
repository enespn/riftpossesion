'use strict';
// Caps concurrent Socket.IO connections per client IP so one machine cannot fill the room table or the CPU
// (every createRoom builds a board). Rejected handshakes see `connect_error` with message TOO_MANY_CONNECTIONS.

// Same rule Express applies for `trust proxy = <hops>`: with N trusted proxies the client is the Nth entry
// from the right of X-Forwarded-For; entries further left are client-supplied and ignored.
function clientIp(socket, trustProxy) {
  const direct = socket.handshake.address || (socket.request.socket && socket.request.socket.remoteAddress) || '';
  if (typeof trustProxy !== 'number' || trustProxy < 1) return direct;
  const header = socket.handshake.headers['x-forwarded-for'];
  if (typeof header !== 'string') return direct;
  const chain = header.split(',').map((s) => s.trim()).filter(Boolean);
  return chain[chain.length - trustProxy] || direct;
}

function createIpLimit({ max, trustProxy }) {
  const counts = new Map();
  return function ipLimit(socket, next) {
    const ip = clientIp(socket, trustProxy);
    const n = counts.get(ip) || 0;
    if (n >= max) return next(new Error('TOO_MANY_CONNECTIONS'));
    counts.set(ip, n + 1);
    socket.on('disconnect', () => {
      const left = (counts.get(ip) || 1) - 1;
      if (left <= 0) counts.delete(ip);
      else counts.set(ip, left);
    });
    next();
  };
}

module.exports = { createIpLimit, clientIp };

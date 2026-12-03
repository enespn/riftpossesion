// Deploy-time configuration (external file so the CSP can stay script-src 'self').
// serverOrigin: '' = same origin (local dev, the server serves public/). Otherwise the game server origin (no trailing slash).
(function () {
  const host = location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  window.RIFT_CONFIG = { serverOrigin: isLocal ? '' : 'https://riftpossession-server.onrender.com' };
})();

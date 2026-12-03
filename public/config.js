// Deploy-time configuration (external file so the CSP can stay script-src 'self').
// serverOrigin: '' = same origin (local dev, the server serves public/).
// On Cloudflare Pages set it to the game server origin, e.g. 'https://<name>.onrender.com' (no trailing slash).
window.RIFT_CONFIG = { serverOrigin: '' };

// Server wake-up helper (free hosts such as Render sleep when idle; the first request can take ~50 s).
// Loaded before app.js. Exposes window.RiftServer = { origin, url(path), waitUntilAwake() }.
(function () {
  const cfg = window.RIFT_CONFIG || {};
  const origin = String(cfg.serverOrigin || '').replace(/\/+$/, '');
  const SHOW_BANNER_AFTER_MS = 2000;
  const ATTEMPT_TIMEOUT_MS = 8000;
  const RETRY_DELAY_MS = 2000;

  function url(path) {
    return origin + path;
  }

  function setBanner(visible) {
    const el = document.getElementById('server-wake-banner');
    if (el) el.classList.toggle('hidden', !visible);
  }

  // Any HTTP answer (even 503 from a DB check) means the process is up. no-cors: the response is opaque, which is
  // enough here, and it works even though /healthz is mounted before the server's CORS middleware.
  async function ping() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ATTEMPT_TIMEOUT_MS);
    try {
      await fetch(url('/healthz'), { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  // Resolves once the server answers. Shows a non-blocking banner if it takes longer than ~2 s.
  async function waitUntilAwake() {
    const bannerTimer = setTimeout(() => setBanner(true), SHOW_BANNER_AFTER_MS);
    try {
      while (!(await ping())) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    } finally {
      clearTimeout(bannerTimer);
      setBanner(false);
    }
  }

  window.RiftServer = { origin, url, waitUntilAwake };
})();

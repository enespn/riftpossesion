// Anonymous visit statistics (no cookies, no IP stored client side, no third parties).
// Sends start / beat (every ~30 s while the tab is visible) / end (pagehide). All errors are swallowed.
(function () {
  const VISITOR_KEY = 'rift_visitor_id';
  const IGNORE_KEY = 'rift_admin_ignore';
  const BEAT_MS = 30000;

  function safeGet(storage, key) {
    try {
      return storage.getItem(key);
    } catch {
      return null;
    }
  }
  function safeSet(storage, key, value) {
    try {
      storage.setItem(key, value);
    } catch {
      /* storage unavailable */
    }
  }

  if (safeGet(window.localStorage, IGNORE_KEY) === '1') return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const b = new Uint8Array(16);
    window.crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  function getId(storage, key) {
    let id = safeGet(storage, key);
    if (!id) {
      id = uuid();
      safeSet(storage, key, id);
    }
    return id;
  }

  let visitorId;
  let sessionId;
  try {
    visitorId = getId(window.localStorage, VISITOR_KEY);
    sessionId = getId(window.sessionStorage, 'rift_session_id');
  } catch {
    return;
  }

  const origin = String((window.RIFT_CONFIG && window.RIFT_CONFIG.serverOrigin) || '').replace(/\/+$/, '');
  const endpoint = (window.RiftServer ? window.RiftServer.url('/api/analytics/hit') : origin + '/api/analytics/hit');

  function send(type) {
    try {
      fetch(endpoint, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId, sessionId, type }),
      }).catch(() => {});
    } catch {
      /* ignore */
    }
  }

  let timer = null;
  function startTimer() {
    if (timer === null) timer = setInterval(() => send('beat'), BEAT_MS);
  }
  function stopTimer() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  send('start');
  if (document.visibilityState === 'visible') startTimer();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      send('beat');
      startTimer();
    } else {
      stopTimer();
    }
  });
  window.addEventListener('pagehide', () => {
    stopTimer();
    send('end');
  });
})();

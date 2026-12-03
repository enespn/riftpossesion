// Admin stats page (self-contained; does not load app.js).
(function () {
  const TOKEN_KEY = 'rift_admin_token';
  const IGNORE_KEY = 'rift_admin_ignore';
  const REFRESH_MS = 60000;

  const STRINGS = {
    en: {
      title: 'Site statistics',
      tokenLabel: 'Admin token',
      login: 'Log in',
      logout: 'Log out',
      refresh: 'Refresh',
      liveNow: 'Online now',
      today: 'Today',
      last7d: 'Last 7 days',
      last30d: 'Last 30 days',
      visitors: 'Visitors',
      sessions: 'Sessions',
      avg: 'Avg. time on site',
      date: 'Date (UTC)',
      daily: 'Last 30 days',
      updated: 'Updated: ',
      empty: 'Enter the admin token.',
      e401: 'Wrong token.',
      e404: 'Stats are disabled on the server.',
      e429: 'Too many attempts. Try again later.',
      eNet: 'Could not reach the server. It may be waking up; try again in a minute.',
      eOther: 'Unexpected server error.',
    },
    tr: {
      title: 'Site istatistikleri',
      tokenLabel: 'Yönetici anahtarı',
      login: 'Giriş yap',
      logout: 'Çıkış yap',
      refresh: 'Yenile',
      liveNow: 'Şu an çevrimiçi',
      today: 'Bugün',
      last7d: 'Son 7 gün',
      last30d: 'Son 30 gün',
      visitors: 'Ziyaretçi',
      sessions: 'Oturum',
      avg: 'Ort. site süresi',
      date: 'Tarih (UTC)',
      daily: 'Son 30 gün',
      updated: 'Güncellendi: ',
      empty: 'Yönetici anahtarını gir.',
      e401: 'Anahtar yanlış.',
      e404: 'İstatistikler sunucuda kapalı.',
      e429: 'Çok fazla deneme. Daha sonra tekrar dene.',
      eNet: 'Sunucuya ulaşılamadı. Uyanıyor olabilir; bir dakika sonra tekrar dene.',
      eOther: 'Beklenmeyen sunucu hatası.',
    },
    ko: {
      title: '사이트 통계',
      tokenLabel: '관리자 토큰',
      login: '로그인',
      logout: '로그아웃',
      refresh: '새로고침',
      liveNow: '현재 접속 중',
      today: '오늘',
      last7d: '최근 7일',
      last30d: '최근 30일',
      visitors: '방문자',
      sessions: '세션',
      avg: '평균 체류 시간',
      date: '날짜 (UTC)',
      daily: '최근 30일',
      updated: '업데이트: ',
      empty: '관리자 토큰을 입력하세요.',
      e401: '토큰이 올바르지 않습니다.',
      e404: '서버에서 통계가 비활성화되어 있습니다.',
      e429: '시도 횟수가 너무 많습니다. 나중에 다시 시도하세요.',
      eNet: '서버에 연결할 수 없습니다. 깨어나는 중일 수 있으니 1분 후 다시 시도하세요.',
      eOther: '예기치 않은 서버 오류.',
    },
  };

  function pickLang() {
    let saved = null;
    try {
      saved = localStorage.getItem('rift_lang');
    } catch {
      /* ignore */
    }
    if (saved && STRINGS[saved]) return saved;
    const nav = String(navigator.language || 'en').slice(0, 2).toLowerCase();
    return STRINGS[nav] ? nav : 'en';
  }
  const lang = pickLang();
  const S = STRINGS[lang];
  document.documentElement.lang = lang;

  const $ = (id) => document.getElementById(id);
  const origin = String((window.RIFT_CONFIG && window.RIFT_CONFIG.serverOrigin) || '').replace(/\/+$/, '');
  let timer = null;
  let busy = false;

  function setText(id, text) {
    $(id).textContent = text;
  }
  document.title = S.title;
  setText('adm-title', S.title);
  setText('adm-token-label', S.tokenLabel);
  setText('adm-login-btn', S.login);
  setText('adm-logout', S.logout);
  setText('adm-refresh', S.refresh);
  setText('adm-live-label', S.liveNow);
  setText('adm-daily-title', S.daily);
  setText('adm-th-date', S.date);
  setText('adm-th-visitors', S.visitors);
  setText('adm-th-sessions', S.sessions);
  setText('adm-th-avg', S.avg);

  function getToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
  function setToken(v) {
    try {
      if (v) sessionStorage.setItem(TOKEN_KEY, v);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  }

  function fmtDuration(sec) {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  function showMsg(text) {
    setText('adm-msg', text || '');
  }
  function showView(loggedIn) {
    $('adm-login').classList.toggle('adm-hidden', loggedIn);
    $('adm-dash').classList.toggle('adm-hidden', !loggedIn);
  }
  function stopAuto() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }
  function startAuto() {
    if (timer === null) {
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') loadStats();
      }, REFRESH_MS);
    }
  }
  function logout() {
    setToken(null);
    stopAuto();
    $('adm-token').value = '';
    showView(false);
  }

  function errorFor(status) {
    if (status === 401) return S.e401;
    if (status === 404) return S.e404;
    if (status === 429) return S.e429;
    return S.eOther;
  }

  async function api(path, token) {
    return fetch(origin + path, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
  }

  function card(title, data) {
    const wrap = document.createElement('div');
    wrap.className = 'adm-card';
    const h = document.createElement('h3');
    h.textContent = title;
    const dl = document.createElement('dl');
    const rows = [
      [S.visitors, String(data.visitors)],
      [S.sessions, String(data.sessions)],
      [S.avg, fmtDuration(data.avgDurationSec)],
    ];
    for (const [k, v] of rows) {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      dl.append(dt, dd);
    }
    wrap.append(h, dl);
    return wrap;
  }

  function render(stats) {
    setText('adm-live-value', String(stats.liveNow));
    const cards = $('adm-cards');
    cards.replaceChildren(card(S.today, stats.today), card(S.last7d, stats.last7d), card(S.last30d, stats.last30d));
    const rows = $('adm-rows');
    rows.replaceChildren();
    const daily = Array.isArray(stats.daily) ? stats.daily.slice().reverse() : [];
    for (const d of daily) {
      const tr = document.createElement('tr');
      for (const v of [d.date, String(d.visitors), String(d.sessions), fmtDuration(d.avgDurationSec)]) {
        const td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      }
      rows.appendChild(tr);
    }
    const when = stats.generatedAt ? new Date(stats.generatedAt) : new Date();
    setText('adm-updated', S.updated + when.toLocaleString(lang));
  }

  async function loadStats() {
    const token = getToken();
    if (!token) return logout();
    if (busy) return;
    busy = true;
    try {
      const res = await api('/api/admin/stats', token);
      if (res.status === 401) {
        logout();
        showMsg(S.e401);
        return;
      }
      if (!res.ok) {
        showMsg(errorFor(res.status));
        return;
      }
      render(await res.json());
      showMsg('');
    } catch {
      showMsg(S.eNet);
    } finally {
      busy = false;
    }
  }

  async function login() {
    const token = $('adm-token').value.trim();
    if (!token) return showMsg(S.empty);
    const btn = $('adm-login-btn');
    btn.disabled = true;
    try {
      const res = await api('/api/admin/ping', token);
      if (res.status !== 204 && !res.ok) {
        showMsg(errorFor(res.status));
        return;
      }
      setToken(token);
      try {
        localStorage.setItem(IGNORE_KEY, '1');
      } catch {
        /* ignore */
      }
      $('adm-token').value = '';
      showMsg('');
      showView(true);
      startAuto();
      await loadStats();
    } catch {
      showMsg(S.eNet);
    } finally {
      btn.disabled = false;
    }
  }

  $('adm-login-btn').addEventListener('click', login);
  $('adm-token').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') login();
  });
  $('adm-refresh').addEventListener('click', () => loadStats());
  $('adm-logout').addEventListener('click', () => {
    logout();
    showMsg('');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && getToken()) loadStats();
  });

  if (getToken()) {
    showView(true);
    startAuto();
    loadStats();
  } else {
    showView(false);
  }
})();

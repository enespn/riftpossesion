# Rift Possession — Proje Rehberi

League of Legends şampiyonlarıyla oynanan, tarayıcı tabanlı bir **hex bölge/trivia strateji oyunu**.
37 altıgenden (4-5-6-7-6-5-4) oluşan bir tahtada her hex bir kriter taşır (Bölge, Rol, Skin serisi, Tür,
Cinsiyet, Çıkış yılı, Kaynak, Menzil, Mekanik). Oyuncu bir hex seçer ve o kritere uyan bir şampiyon adı yazar;
doğruysa hex'i ve kritere uyan komşuları ele geçirir.

> Yol haritası ve MVP planı: [docs/ROADMAP.md](docs/ROADMAP.md). Yeniden yapılandırma bu plana göre ilerler.

## Komutlar (proje kökünde)

| Komut | İş |
|---|---|
| `npm start` | Sunucu → http://localhost:3000 |
| `npm run dev` | `node --watch` ile geliştirme |
| `npm test` | Tüm workspace testleri (Vitest, `packages/game-core/test/`) |
| `npm run golden:check` | Tahta üretimi, kriter eşleşmeleri, en iyi şampiyonlar ve gerçek socket oturumlarını (9 senaryo, ~13 sn) `test/golden/` kayıtlarıyla karşılaştırır. **Oyun mantığına ya da socket akışına dokunan her değişiklikten sonra çalıştır.** |
| `npm run data:sync` / `data:check` | Veriyi resmi kaynaklardan üretir (pack JSON + `docs/data-report.md`) / sadece karşılaştırır, yazmaz (0 güncel, 1 fark, 2 hata). Mantık `scripts/data/lib/pipeline.js`; elle kaynaklı listeler `packages/pack-lol/curation/`, tanımlar `MECHANICS.md`, override'lar `scripts/data/overrides.json` (kaynak+gerekçe zorunlu). `.github/workflows/data-freshness.yml` günlük kontrol edip issue açar |
| `npm run golden:write` | Kayıtları yeniden üretir. Sadece davranış değişikliği bilerek kabul edildiyse kullan ve commit'te belirt |
| `npm run lint` / `npm run format:check` | ESLint / Prettier (mevcut kod henüz formatlanmadı) |

Node 26 (`.nvmrc`), Git kurulu. Ajan shell'leri PATH'i görmüyorsa komut başına:
`$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User');`

## Mevcut yapı (Faz 2 sonrası, npm workspaces)

| Dosya | Satır | İçerik |
|---|---|---|
| `packages/game-core/` | — | **Saf oyun motoru** (ESM, sıfır bağımlılık, Node API'si yok, tarayıcıda da çalışır). `createGame(pack)` → `generateBoard`, `matchesCriteria`, `resolveChampionName`, `validateMove`, `registerMistake`, `applyMove`, `findConnectedChain`, `calculateOptimalChampions`. Modüller: rng, board, criteria, resolveName, rules, optimal, pack. `applyMove`/`registerMistake` verilen state'i yerinde değiştirir (istemcide klonla) |
| `packages/pack-lol/` | — | LoL veri paketi: champions, skins (groups), criteria (sıra RNG'yi etkiler, değiştirme), quotas, aliases (`rhaast→Kayn`), matchRules (Manaless, yıl aralıkları). game-core'da LoL'e özgü hiçbir şey yok |
| `apps/server/src/` | — | `@rift/server` (CommonJS, game-core'u `require(esm)` ile yükler). `index.js` (listen), `app.js` (`createApp`, test için listen etmez), `config.js` (env + `DEFAULTS.rateLimits`; `.env` `process.loadEnvFile()` ile), `engine.js` (game-core + pack-lol), `http/routes/` (health, leaderboard, player), `socket/` (`handlers/{matchmaking,room,game}.js`, `validators.js` zod şemaları, `rateLimit.js` token bucket, `auth.js` handshake token, `guard.js`, `payloads.js`, `membership.js` kopma/dönme/ayrılma), `rooms/` (RoomManager üye anahtarı = playerId ya da socket.id, `turnTimer.js` tek setTimeout + duraklatma, `timing.js`, `lifecycle.js` oyun sonu/forfeit, matchmaker), `services/` (token, player, daily, leaderboard, gameRecorder), `db/` (`migrations/*.sql`, `migrate.js`, `pool.js`, `sanitize.js` URL maskeleme, `repositories/{pg,memory}.js`). Log: pino |
| `apps/server/test/` | — | Vitest unit (memory repo, fake timers) + `test/integration/` (gerçek Neon, `test_<rastgele>` izole şema, sonra düşürülür) |
| `public/app.js` | ~4500 | Tek dosya vanilla JS istemci: i18n (TRANSLATIONS: en/tr/ko, `tx(key)`), ekran yönetimi + URL routing, tahta SVG çizimi, autocomplete, socket handler'ları, endgame/istatistik/paylaşım modalları. Ayrı bölümler: "Guest identity" (`ensurePlayer`, token `rift_player_token`), "Turn timer" (saf `computeTimerView`, 250 ms interval), "Session resume" |
| `public/config.js`, `wakeup.js`, `vendor/`, `_headers`, `_redirects` | — | Ayrı origin deploy (Cloudflare Pages istemci + Render sunucu). `RIFT_CONFIG.serverOrigin` boş = aynı origin; tüm fetch/socket `RiftServer.url()`/`RiftServer.origin` üzerinden. `wakeup.js` Render uykudayken "sunucu uyanıyor" bandı. **socket.io sürümü yükseltilince `npm run vendor:socketio` çalıştırıp `public/vendor/socket.io.min.js` commit'lenmeli** (şu an 4.8.4). `_headers` CSP'sinde `SERVER_HOST` deploy'da doldurulur |
| `public/index.html` | ~670 | Tüm ekranlar ve modallar tek sayfada (`hidden` class ile geçiş) |
| `public/style.css` | büyük | Tüm stiller; `device-mobile` / `device-pc` body class'ları |
| `scripts/generate_*.js`, `scripts/cache_champ_icons.js`, `scripts/verify_all.js` | — | Tek seferlik asset üretim/indirme scriptleri (oyun çalışırken kullanılmaz) |
| `scripts/golden.js`, `scripts/golden-sessions.js`, `test/golden/*.json` | — | Davranış regresyon kayıtları (bkz. Komutlar) |
| `public/assets/` | — | champions (173 png, DDragon'dan), icons, regions, skins (svg) |

Veritabanı: Neon Postgres (`players`, `daily_runs` UNIQUE(player_id,date), `matches`). `DATABASE_URL` yoksa memory repo. `npm run db:migrate`, `npm run test:integration`.
**`.env` (DATABASE_URL, SESSION_SECRET) asla loglanmaz, raporlanmaz, commit edilmez.** Testler/golden memory repo ile; gerçek DB'ye test verisi yazılmaz. **Smoke/manuel test sunucusu (3000 dışı port) her zaman `STORAGE=memory` ile başlatılır** (boş DATABASE_URL Windows'ta yok sayılır ve .env yüklenir).
Çalışma zamanı bağımlılıkları: express 4, socket.io, zod, compression (gzip/br; cache politikası `apps/server/src/http/cache.js`), helmet (sıkı CSP açık: `apps/server/src/http/csp.js`; inline script/stil ve dış origin eklenemez), cors, express-rate-limit, pg, pino. Dev: eslint, prettier, vitest, socket.io-client, pino-pretty. Kök `overrides.ws` audit için. Build adımı ve TypeScript yok. Git var (yerel, uzak repo yok).
İstemci (`public/`) henüz game-core'u kullanmıyor: `getResolvedChampionName` ve autocomplete kendi kopyalarıdır (Faz 3'te değişecek).

## Oyun kuralları (iş mantığı — değiştirmeden önce anla)

- **Tahta**: `generateBoard(seed)`. ⚠️ Kategori kotaları toplamı **39** (37 değil): 39 kriter seçilip karıştırılıyor, ilk 37'si tahtaya çıkıyor,
  bu yüzden bazı tahtalarda GENDER/RANGE hiç yok ya da REGION 7 (bkz. ROADMAP §2 #15). Ağırlıklı rastgele kriter seçimi, sonra
  simulated annealing ile yerleşim (komşu aynı kategori yasak, satır çeşitliliği, sol/sağ ve kuzey/güney dengesi).
  Seed varsa `createSeededRng` (FNV-1a + mulberry32) → **Günlük mod tahtası tarihe (UTC `YYYY-MM-DD`) göre deterministik**.
  RNG çağrı sırası değişirse günlük tahta değişir: dikkat. **Ayrıca** `selectBalancedCriteria` içindeki `.sort(() => 0.5 - rng())`
  JS motorunun sıralama algoritmasına bağlı: aynı seed Chrome/Firefox/Safari'de farklı tahta üretebilir. Tahta sadece sunucuda üretilir (bkz. ROADMAP §1.4).
- **Eşleşme**: `matchesCriteria(champ, critName)`, sırayla skin serisi, bölge, menzil, rol, tür, cinsiyet, traits (mekanikler),
  kaynak ("Manaless" özel), yıl aralıkları. Şampiyon verisinde alanlar tekil ya da dizi olabilir.
  Kurallar `pack-lol/matchRules.json`'da veri olarak durur. "Released 2024+" = `year > 2023` (2023 çıkışlılar "2019-2023"te).
- **İsim çözümleme** (`submitMove`): tam eşleşme → ≥3 karakterde önek → içerir. Kilit açıksa kilitsiz olan tercih edilir. `rhaast` → Kayn.
  İstemcide `getResolvedChampionName` aynı mantığın kopyası: **ikisi senkron tutulmalı**. Bilinen fark: autocomplete önerileri alfabetik,
  çözümleme pack sırasına göre ilk adayı seçer. Önerinin en üstü ile Enter'da gönderilen isim farklı olabilir.
- **Zincirleme (chaining)**: AÇIK → BFS ile kritere uyan bağlı tüm hex'ler (`findConnectedChain`); KAPALI → yalnızca kritere uyan doğrudan komşular.
  2 oyunculu modda rakibin hex'leri çalınabilir; hedef hex nötr olmak zorunda.
- **Şampiyon kilidi**: Açıkken kullanılan şampiyon tekrar kullanılamaz (`usedChampions`).
- **Modlar**: `same_screen` (tek soket, 2 oyuncu), `online_summoners` (ayar anahtarına göre eşleştirme kuyruğu), `friend` (oda kodu; 3.+ kişi izleyici),
  `solo` (Solo-Bolo), `daily_solo` (150 sn, chaining+locking zorunlu, günlük seed).
- **Solo puanlama**: bir hamlede N hex → N(N+1)/2 puan. k. hata → −k(k+1)/2. 37 hex'in hepsi en az bir kez alınınca biter.
- **2 oyuncu bitişi**: nötr hex kalmayınca. Çoğunluk kazanır. Süre dolarsa sıra geçer (timeouts sayılır).
- **Oyun sonu**: `calculateOptimalChampions` "en iyi şampiyonlar" listesini üretir.

## Socket olayları (istemci ↔ sunucu sözleşmesi)

İstemci → sunucu: `findMatch {settings}`, `cancelMatchmaking`, `createRoom {settings}` (sadece friend; sunucu 6 karakterlik kod üretir, oluşturan P1),
`joinRoom {roomCode?, settings, mode}` (friend: sadece var olan odaya; solo/daily_solo/same_screen: `roomCode` yok sayılır, sunucu `SOLO-XXXXXX` üretir),
`toggleChaining`, `toggleChampionLocking`, `setRoundDuration` (host, sadece oyun başlamadan), `submitMove {hexId, champName≤40}`, `requestRematch` (sadece gameOver sonrası; daily'de yok),
`leaveGame` (online 2 oyunculu maç sürerken = anında hükmen yenilgi).
Bağlantı: `io({ auth: { token } })` (misafir token'ı; yoksa anonim, yeniden bağlanamaz, daily oynayamaz).
Sunucu → istemci: `matchmakingQueued`, `matchmakingCancelled`, `matchFound`, `initSession`, `resumeSession` (kimlikli oyuncu bağlanınca aktif odası varsa, tam durum),
`gameStart`, `turnTimer {currentPlayer, turnEndsAt, turnStartedAt, totalDuration, paused, remainingMs, serverNow}` (geri sayımı istemci yapar; `timerUpdate` YOK),
`settingsUpdated`, `moveSuccess`, `hexVibrate {hexId, reason, playerNum, penalty, code}` (code: INVALID_CHAMPION, CRITERIA_MISMATCH, CHAMPION_LOCKED, ALREADY_PLAYED_ON_HEX; nötr olmayan hex → hexVibrate değil errorMsg), `turnPass`, `opponentConnectionChanged {playerNum, connected, reconnectDeadline}`,
`gameOver` (+ forfeitte `reason:'forfeit', forfeitedPlayerNum, forfeitCause:'left'|'disconnect'`), `rematchStatusUpdate`, `playerDisconnected` (sadece kalıcı ayrılmada), `errorMsg(msg, code?)`.
`errorMsg` kodları: `ROOM_NOT_FOUND`, `SETTINGS_LOCKED`, `DAILY_NO_REMATCH`, `INVALID_REQUEST`, `SERVER_BUSY`, `AUTH_REQUIRED`, `DAILY_ALREADY_PLAYED`, `GAME_OVER`, `SESSION_REPLACED`, `NOT_YOUR_TURN`, `HEX_NOT_FOUND`, `HEX_NOT_NEUTRAL`. İstemci koda göre yerelleştirir.
**i18n kuralı: sunucunun gönderdiği her insan metninin yanında kod + parametre olur** (İngilizce metin sadece yedek): `hexVibrate.code` (+ `params.champName` ALREADY_PLAYED_ON_HEX'te), `turnPass.reasonCode/reasonParams` (red kodları, `MOVE_CLAIMED {champName,count}`, `TIMER_EXPIRED_RESET`, `TIMER_EXPIRED_PASS {playerNum}`), `gameOver.messageCode/messageParams` (`SOLO_ALL_CAPTURED {score}`, `SOLO_TIME_UP {score,duration}`), `matchmakingQueued.code` (`MATCHMAKING_SEARCHING`). Yeni metin eklerken kodu da ekle. İstemcide `npm run i18n:check` (en/tr/ko anahtar eşitliği, index.html'de çevirisiz metin yok). Skin serisi adları tr/ko'da resmi Riot adları: `public/data/criterionNames.json` (`data:sync` üretir).
Yeniden bağlanma: `RECONNECT_GRACE_SECONDS` (45). Online'da sıra kopandaysa zamanlayıcı durur, dönmezse forfeit. Daily'de 150 sn kopukken de akar.
Tüm payload'lar `apps/server/src/socket/validators.js` (zod) ile doğrulanır; bozuk oyun içi payload sessizce düşer. Rate limit aşımı → olay düşer, ısrarda bağlantı kesilir.
REST: `POST /api/player {nickname?}` → `{playerId, nickname, token}`; `GET/PATCH /api/player/me` (Bearer); `GET /api/leaderboard/daily?date=` (Bearer opsiyonel → satırlarda `isMe`);
`GET /api/leaderboard/daily/me` (Bearer); `POST /api/leaderboard/daily` → 410 (daily skoru sunucu kendisi kaydeder); `GET /healthz` → `{ok, db}`. Diğer GET'ler `index.html`'e düşer (SPA rotaları: `/`, `/lobby`, `/room`, `/game`).

**Bir olayın payload'ını değiştirirsen iki tarafı da aynı değişiklikte güncelle** (backend-dev sözleşmeyi raporlar, frontend-dev uygular).

## Bilinen kritik sorunlar (yayın öncesi düzeltilecek)

Faz 2'de kapananlar: oda ele geçirme, oda kodları, doğrulama/rate limit/CORS, ayar kilidi, leaderboard hilesi (daily sunucu otoriteli),
günlük tekrar (DB'de günde tek run), kalıcılık (Neon), yeniden bağlanma, saniyelik timer yayını, npm audit. Tam liste: ROADMAP §2.

1. Odalar bellekte: sunucu yeniden başlarsa aktif maçlar kaybolur (daily run'lar checkpoint skoruyla kapanır).
2. Misafir token'ı localStorage'da: temizleyen/başka cihaza geçen günlük modu tekrar oynayabilir (ROADMAP #18).
3. Anonim (token'sız) oyuncunun kopması forfeit üretmiyor, rakip sadece `playerDisconnected` alır.
4. Prod'da `TRUST_PROXY=1` (Render) ayarlanmazsa REST rate limit **ve IP başına 40 soket sınırı (`MAX_SOCKETS_PER_IP`)** herkesi tek IP görür; tüm oyuncular toplam 40 bağlantıya sıkışır. Deploy'da mutlaka `TRUST_PROXY=1` (render.yaml'da var). Güvenlik denetimi: `docs/security-audit.md`.
5. Solo modlar sunucuda oynanıyor (istemciye taşıma yayından sonraya ertelendi).

## Hukuki kısıt: Riot IP'si (önemli)

Şampiyon adları ve görselleri Riot Games'e ait. Riot'un "Legal Jibber Jabber" politikası ücretli erişimi/paywall'u (abonelik, premium katman)
ve bağış toplamayı yazılı lisans olmadan yasaklıyor. Ayrıca "oyun ve uygulamalarda IP kullanımı"nı genel olarak kısıtlıyor.
Sitede zorunlu feragat metni bulunmalı. Monetizasyonla ilgili her özellik [docs/ROADMAP.md](docs/ROADMAP.md) §4'teki stratejiye uymalı.
Oyun motoru **veri setinden bağımsız** tasarlanmalı (LoL sadece bir "paket" olmalı).

## Çalışma kuralları

- **KESİN KURAL: Ücretli hiçbir şey kullanılmaz.** Ücretli servis, alan adı, lisans ya da sonradan ücretlenen deneme yok.
  Sadece ücretsiz katmanlar ve ücretsiz açık kaynak paketler (MIT/Apache/BSD/ISC vb.). Kart doğrulaması isteyen ücretsiz katmanlar için önce kullanıcıya sor.
- Kullanıcıyla Türkçe konuş. Kod, değişken ve commit mesajları İngilizce.
- **Veri doğruluğu kuralı:** Oyundaki hiçbir bilgi yanlış ya da eski olamaz. Şampiyon verisi elle yazılmaz; `npm run data:sync` ile resmi kaynaklardan
  üretilir (ROADMAP Faz 2.5). Elle düzeltme sadece `overrides.json`'da kaynak + gerekçeyle. Veri değişikliği fark raporuyla kullanıcıya sunulmadan uygulanmaz.
- Kural motoru sunucu otoritesindedir. İstemci asla skor/sonuç belirlemez.
- Oyun mantığını (eşleşme, tahta, puan, isim çözümleme) tek bir paylaşılan modülde topla, çoğaltma.
- Yeni UI metni → `TRANSLATIONS` içine **en, tr, ko** üçüne birden ekle.
- Kullanıcıdan gelen her string `escapeHtml` ile veya `textContent` olarak basılır. Yeni `innerHTML` ile ham girdi basma.
- **Ana oturum orkestratördür, kod yazmaz.** Planlar, görev tanımı yazar, ajanları yönetir, sonuçları kontrol eder ve raporlar.
  Kod değişikliklerinin tamamı subagent'lara yaptırılır: arayüz için `frontend-dev`, sunucu/DB/oyun motoru/deploy için `backend-dev` (`.claude/agents/`).
  Ana oturum yalnızca plan dokümanlarını, CLAUDE.md'yi, ajan tanımlarını ve hafızayı düzenler.
- Asset scriptleri (`generate_*.js`) oyun koduna dahil değil. Onlara dokunurken bunu bil.

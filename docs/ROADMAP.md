# Rift Possession — Mimari & MVP Yol Haritası

_Hazırlandı: 2026-12-02 · Kaynak: v1.0.4 kod incelemesi_

## 1. Hedef mimari

### 1.1 Temel kararlar
| Konu | Karar | Neden |
|---|---|---|
| Repo | Tek repo, npm workspaces | Paylaşılan oyun motoru hem sunucuda hem istemcide kullanılacak |
| Oyun motoru | `packages/game-core`: saf fonksiyonlar, IO yok | Kural mantığı şu an sunucu ve istemcide ikiye kopyalanmış. Test edilebilir hale gelir |
| Veri | Şampiyon/skin/kriter verisi JSON "paket" olarak (`packs/lol/*.json`) | Kod değiştirmeden veri güncellemesi. İleride IP'den bağımsız tema paketi (bkz. §4) |
| Frontend | Vite + vanilla JS ES modülleri (framework yok) | Mevcut kodu yeniden yazmadan modüllere bölmek. Build, minify, cache-busting |
| Backend | Node + Express + Socket.IO (aynen), modüllere bölünmüş | Çalışan altyapıyı korumak |
| DB | PostgreSQL (Neon free) + `pg` + düz SQL migration | Ücretsiz, uyumayan, ileride ücretli plana sorunsuz geçiş; ORM bağımlılığı yok |
| Aktif oda durumu | Bellekte kalır (MVP). Çok instance olunca Redis (Upstash free) + socket.io adapter | DB'ye her hamle yazılmaz. Sadece maç sonu yazılır |
| Kimlik | MVP: misafir kimliği (sunucunun imzaladığı `playerId`, localStorage'da). Sonra: opsiyonel Google girişi | Kayıt engeli olmadan oynanır. Leaderboard ve yeniden bağlanma için kimlik gerekir |
| Doğrulama | `zod` şemaları (socket payload + REST) | Her olay şu an doğrulamasız |
| Test | Vitest (game-core öncelikli) | Günlük tahta determinizmi ve puanlama regresyonları |

### 1.2 Klasör yapısı
```
rift-possession/
├─ package.json                 # workspaces, ortak scriptler
├─ .env.example
├─ packages/
│  └─ game-core/                # SAF oyun motoru (sunucu + istemci)
│     ├─ src/rng.js             # createSeededRng, pickWeightedUnique
│     ├─ src/board.js           # generateBoard, komşuluk, annealing
│     ├─ src/criteria.js        # matchesCriteria
│     ├─ src/resolveName.js     # şampiyon adı çözümleme (tek kaynak)
│     ├─ src/rules.js           # applyMove, chain, scoring, isGameOver
│     ├─ src/optimal.js         # calculateOptimalChampions
│     └─ test/                  # günlük seed snapshot testleri dahil
├─ packs/
│  └─ lol/ champions.json, skins.json, criteria.json, quotas.json
├─ apps/
│  ├─ server/
│  │  └─ src/
│  │     ├─ index.js            # bootstrap
│  │     ├─ config.js           # env okuma
│  │     ├─ http/routes/        # leaderboard, daily, health, player
│  │     ├─ socket/             # handlers/ (matchmaking, room, game), validators
│  │     ├─ rooms/              # RoomManager, TurnTimer, Matchmaker
│  │     ├─ services/           # leaderboardService, dailyService, playerService
│  │     └─ db/                 # schema.js, client.js, migrations/
│  └─ web/
│     ├─ index.html
│     └─ src/
│        ├─ main.js
│        ├─ net/socket.js       # tek socket katmanı, olay sabitleri
│        ├─ i18n/en.json tr.json ko.json
│        ├─ screens/            # start, options, waiting, game
│        ├─ components/         # board, autocomplete, modals (endgame, stats, bestChamps, leaderboard, howTo)
│        ├─ state/store.js      # global let'lerin yerine tek state
│        ├─ ads/                # reklam yerleşimi (consent sonrası)
│        └─ styles/             # style.css bölünmüş
├─ scripts/                     # generate_*.js, cache_champ_icons.js
└─ docs/
```

### 1.3 Veritabanı şeması (MVP)
```
players        id uuid PK, nickname varchar(16), created_at, last_seen_at,
               auth_provider null, auth_sub null, flags jsonb
daily_challenges  date PK, seed text, board_hash text
daily_runs     id PK, player_id FK, date FK, score int, time_seconds int,
               moves jsonb, verified bool, created_at,
               UNIQUE(player_id, date)          -- günde tek kayıt
matches        id PK, mode, settings jsonb, p1_id, p2_id, winner smallint,
               p1_score, p2_score, moves jsonb, started_at, ended_at
```
Leaderboard sorgusu: `daily_runs WHERE date=? AND verified ORDER BY score DESC, time_seconds ASC LIMIT 100`.

### 1.4 En büyük ölçekleme kazancı: solo modları istemciye taşımak
`solo` ve `same_screen` modlarında rakip yok. game-core paylaşılınca bu modlar **tamamen tarayıcıda** çalışabilir: socket yok, sunucu zamanlayıcısı yok.
`daily_solo` da istemcide oynanır. Bitişte **hamle listesi** (`[{hexId, champ, t}]`) sunucuya gönderilir. Sunucu aynı seed ile oyunu baştan oynatıp (replay) skoru **kendisi** hesaplar.
Bu hem hileyi kapatır hem de sunucu yükünü yalnızca online PvP'ye indirir. Ücretsiz katmanda ölçeklenmenin anahtarı budur.

**Kısıt (Faz 0'da bulundu):** tahta üretimi `.sort(() => 0.5 - rng())` kullandığı için sonucu JS motoruna bağlı. Aynı seed farklı tarayıcıda farklı tahta verebilir.
Bu yüzden **tahta her zaman sunucuda üretilir** ve istemciye gönderilir (`GET /api/daily` / solo için `GET /api/board`). İstemci sadece kuralları (eşleşme, yayılma, puan) çalıştırır.
Üretimi motordan bağımsız hale getirmek (Fisher-Yates) tüm günlük tahtaları değiştirir. Bu ancak yayından önce, bilinçli bir kararla ve `golden:write` ile yapılır.

## 2. Yayın öncesi düzeltilecek hatalar ve güvenlik açıkları

| # | Sorun | Çözüm | Öncelik |
|---|---|---|---|
| 1 | Leaderboard'a skor ve süre istemciden geliyor (herkes 9999 yazabilir) | Hamle kaydı ile sunucuda replay doğrulaması | 🔴 |
| 2 | Günlük mod: localStorage temizlenince ya da rematch ile sınırsız deneme | `UNIQUE(player_id,date)`, daily'de rematch kapalı | 🔴 |
| 3 | Var olan oda koduna `mode:'solo'` ile katılan oda sahibi olur ve modu ezer | Modu yalnızca oda oluşturulurken ayarla, sunucu kod üretsin | 🔴 |
| 4 | Oda kodu tahmin edilebilir (`RIFT`+3 karakter ≈ 32 bin) | Sunucu tarafında 6+ karakter, çakışma kontrolü | 🟠 |
| 5 | Leaderboard senkron JSON dosyası, ephemeral diskte deploy'da silinir | Postgres | 🔴 |
| 6 | Sayfa yenilenince/bağlantı kopunca maç kaybolur, sayaç boşa döner | `playerId` ile reconnect (30-60 sn tolerans), sonra hükmen yenilgi | 🟠 |
| 7 | Socket payload doğrulaması ve rate limit yok, CORS `*` | zod + olay başına rate limit + CORS whitelist | 🟠 |
| 8 | Ayar değişikliği (`toggleChaining` vb.) oyun başladıktan sonra da serbest | Oyun başlayınca kilitle | 🟡 |
| 9 | PWA manifest'te sadece 72px ikon, `user-scalable=no` | 192/512 ikon, zoom'a izin | 🟡 |
| 10 | `skin-k-da.svg` / `skin-kda.svg` kopya, png+svg ikon karmaşası | Asset temizliği | 🟢 |
| 11 | `activeFriendRoomCode` bildirilmemiş örtük global (`app.js`, 17 yer) | Faz 3'te state modülüne al | 🟠 |
| 12 | i18n `crit` sözlüğünde "True Damage" çift anahtar (mekanik ve skin serisi aynı ad) | Kriter kimliğini `cat:name` yap | 🟡 |
| 13 | `body-parser` yüksek önemde DoS açığı (npm audit) | Faz 2 başında `npm audit fix` | 🟠 |
| 14 | Tahta üretimi JS motoruna bağlı (bkz. §1.4) | Tahta sunucuda üretilir; Fisher-Yates kararı yayından önce | 🟠 |
| 15 | Kota toplamı 39 (37 değil): bazı tahtalarda bir kategori hiç çıkmıyor | **Kullanıcı kararı (2026-12-02): şimdilik dokunulmayacak.** Yayından önce tekrar sorulacak (#14 ile aynı `golden:write`) | ⏸ |
| 16 | "Released 2023+" etiketi `year > 2023` demek | Kullanıcı kararı: etiket "Released 2024+" olacak, sınırlar aynı | 🟡 |
| 17 | Autocomplete'in en üst önerisi ile çözümlenen isim farklı olabilir; autocomplete alias tanımıyor | Faz 3'te ikisi de game-core'u kullanacak | 🟡 |
| 18 | Misafir token'ı localStorage'da: temizleyen/başka cihaza geçen kişi o gün yeniden daily oynayabilir | Bilinen sınır. Faz 5: opsiyonel ücretsiz giriş (Google OAuth) ile kimlik bağlama; liderlikte sadece girişli hesaplar seçeneği | 🟡 |
| 19 | `dailyOnceWarning` metni hâlâ "cihaz başına" diyor | 2c istemci uyarlamasında metni "oyuncu başına" yap | 🟢 |
| 20 | 2 oyunculu online maçta `leaveGame` oyunu bitirmiyor | Kullanıcı kararı (2026-12-02): bilerek ayrılmak = anında hükmen yenilgi (grace yok) | 🟠 |

## 3. Ücretsiz ölçekleme stratejisi

> Fiyatlar üçüncü taraf karşılaştırmalarından alındı (Aralık 2026) ve sık değişiyor. Hesap açmadan önce resmi fiyat sayfasında kontrol et.

> **KESİN KURAL (kullanıcı, 2026-12-02): ücretli hiçbir şey yok.** Alan adı da satın alınmaz. Ücretsiz alt alan adı kullanılır (`*.pages.dev`, `*.onrender.com`).
> Kart doğrulaması isteyen ücretsiz katmanlar (Oracle Cloud, Koyeb) kullanıcı onayı olmadan kullanılmaz.
> **Kartsız varsayılan yığın:** Cloudflare Pages (web) + Render Free (oyun sunucusu, uyuma sorunu kabul edilerek beta için) + Neon Free (DB).
> Uyumayan kartsız WebSocket seçeneği olarak Cloudflare Workers + Durable Objects ücretsiz planı **araştırılacak** (Socket.IO'dan çıkış gerektirir).

| Katman | Öneri | Ücretsiz limit (yaklaşık) | Not |
|---|---|---|---|
| Statik frontend + asset | **Cloudflare Pages** | Sınırsız bant genişliği | 173 şampiyon görseli CDN'den sunulur, sunucu yükü düşer |
| Oyun sunucusu (WebSocket) | **Oracle Cloud Always Free** (ARM VM) | 4 OCPU / 24 GB RAM, sürekli açık | Uyumaz. Kayıtta kart doğrulaması ister. Kurulum emeği gerekir (Docker + Caddy/Cloudflare Tunnel) |
| Hızlı başlangıç alternatifi | Render Free | 750 saat/ay, 512 MB | 15 dk boşta kalınca uyur, ~1 dk soğuk başlangıç. WebSocket maçları için kötü, sadece test için |
| DB | **Neon Postgres Free** | ~0.5 GB, compute 5 dk sonra uyur, ms'lerde uyanır | Supabase free 1 hafta işlem olmazsa projeyi durduruyor, bu yüzden Neon tercih |
| Önbellek / çoklu instance | Upstash Redis Free | (çok instance olunca) | MVP'de gerekmez |
| DNS, TLS, DDoS, WebSocket proxy | Cloudflare Free | — | Alan adı satın alınmaz; ücretsiz alt alan adları kullanılır |
| Hata takibi | Sentry Free | — | |
| Analitik | Cloudflare Web Analytics | — | Çerezsiz, KVKK/GDPR dostu |
| Uptime | UptimeRobot Free | — | |
| CI | GitHub Actions | Public repo'da sınırsız | |

**Kapasite tahmini:** solo modlar istemciye taşınınca tek bir Oracle ARM VM, Socket.IO ile birkaç bin eşzamanlı PvP bağlantısını rahat taşır (oda başına ~2 soket, saniyede 1 timer mesajı). Darboğaz bant genişliğinden önce CPU'daki `calculateOptimalChampions`/annealing olur. İkisi de game-core'a taşınıp istemcide de çalıştırılabilir.

**Timer optimizasyonu:** her saniye `timerUpdate` yerine sadece `turnEndsAt` zaman damgası gönder. Geri sayımı istemci yapar. Mesaj trafiği ~30 kat düşer.

## 4. Monetizasyon: hukuki durum ve strateji ⚠️

Riot'un fan içerik politikası ([riotgames.com/en/legal](https://www.riotgames.com/en/legal)) kısaca şunu söylüyor:
- Yazılı lisans olmadan **ticari proje yasak**. Buna şirket/tüzel kişilik içeren ve bağış toplayan projeler de dahil.
- **Paywall yasak** (Patreon, premium katman vb.). Yani "abonelik" modeli LoL IP'si ile doğrudan mümkün değil.
- Reklam istisnası metinde "web sitesi/yayın/video ile pasif gelir elde eden bireysel oyuncular" için yazılmış. Ayrıca "oyun ve uygulamalarda IP kullanımını yasaklıyoruz" maddesi var.
- Tek ticari kapı: Riot Developer Portal'da ürün kaydı ve bu ürün için verilmiş geçerli bir API anahtarı. Riot bunu istediği an geri alabilir.
- Zorunlu feragat: _"Rift Possession was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project."_

**Önerilen iki aşamalı strateji:**
1. **MVP (LoL paketi):** ücretsiz, paywall yok, feragat metni footer'da. Riot Developer Portal'a ürün olarak başvur ve reklam monetizasyonu için onay iste. Onay gelene kadar reklam kodu "kapalı" bayrakla hazır bekler. Benzer LoL fan oyunlarının reklamla yayında olması emsal sayılmaz, izin yerine geçmez.
2. **Asıl gelir motoru (orijinal tema):** game-core veri paketinden bağımsız olduğu için aynı motorla **kendi IP'n olan** bir tema (orijinal karakterler) ya da serbest lisanslı bir veri seti (ör. mitoloji, ülkeler/bayraklar, hayvanlar, futbolcular yerine kulüp/ülke istatistikleri) yayınlanabilir. Orada reklam (AdSense, CrazyGames/Poki portal dağıtımı), reklamsız abonelik, kozmetik tahta temaları, özel oda özellikleri serbestçe satılabilir.

Bu bölüm hukuki tavsiye değildir. Gelir başlamadan önce bir avukata danışılması önerilir.

## 5. MVP yol haritası

### Faz 0: Temel ✅ (2026-12-02)
- [x] `git init`, `.gitignore`, yerel repo (GitHub repo: henüz yok)
- [x] İç içe klasör düzleştirildi, asset scriptleri `scripts/`'e taşındı
- [x] `.nvmrc` (Node 26), ESLint + Prettier, `.env.example`, `.editorconfig`
- [x] Golden kayıtlar: 6 günlük tahta, şampiyon×kriter tablosu, en iyi şampiyonlar (`npm run golden:check`)
- [ ] Golden kontrolünü Node 22'de de çalıştır (`engines >=22` ile tutarlılık)

### Faz 1: game-core çıkarımı ✅ (2026-12-02)
- [x] Socket oturum kayıtları (9 senaryo, gerçek socket.io-client) refaktörden önce alındı
- [x] Veri `packages/pack-lol/*.json`'a taşındı (plandaki `packs/lol` yerine workspace paketi)
- [x] rng, board, criteria, resolveName, rules, optimal → `packages/game-core` (ESM, saf, pack'ten bağımsız)
- [x] Vitest: 54 test. Sunucu game-core'u kullanıyor, 4 golden kaydın hepsi değişmeden geçiyor
- Tek bilinçli davranış farkı: string olmayan `champName` artık sunucuyu çökertmiyor, `INVALID_CHAMPION` dönüyor

### Faz 2: Backend yeniden yapılandırma + DB (backend-dev)
**2a ✅ (2026-12-02)**
- [x] `apps/server` modül yapısı (rooms/, socket/handlers/, services/, http/), `/healthz`
- [x] Güvenlik: §2 #3, #4, #7, #8, #13; daily rematch kapalı; zod doğrulama, rate limit, CORS whitelist, helmet
- [x] İstemci yeni oda sözleşmesine uyarlandı (sunucu üretimli kodlar, `createRoom`, hata kodları)

**2b ✅ (2026-12-02)**
- [x] Neon + **`pg` + düz SQL migration** (Drizzle yerine: daha az bağımlılık, lisans belirsizliği yok), repository katmanı (pg + memory)
- [x] Misafir kimliği (`POST /api/player` → HMAC imzalı token, socket handshake auth)
- [x] Günlük mod sunucu otoriteli: skor sunucuda kaydedilir, `UNIQUE(player_id,date)`, başlarken `in_progress` satırı (yarıda bırakıp tekrar deneme kapalı). İstemci replay doğrulaması Faz 3'te solo istemciye taşınınca
- [x] Maç kayıtları (`matches`)

**2c ✅ (2026-12-02)**
- [x] Reconnect (45 sn grace, `resumeSession`, SESSION_REPLACED) + hükmen yenilgi (#6); bilerek ayrılma = anında forfeit (#20)
- [x] `timerUpdate` → `turnTimer {turnEndsAt, serverNow, paused}`; oda başına tek `setTimeout`
- [x] Yapılandırılmış log (pino, sır yok)
- [x] Oyun sonu kilidi (`GAME_OVER`), rematch sadece gameOver sonrası, daily checkpoint + bayat run temizliği, leaderboard `isMe`
- [ ] Anonim oyuncu kopmasında forfeit yok (düşük öncelik; neredeyse herkes token'lı)

### Faz 2.5: Veri doğruluğu (Faz 3'ten ÖNCE) — backend-dev
**İlke (kullanıcı, 2026-12-02): oyundaki hiçbir bilgi yanlış ya da eski olamaz.** Elle tutulan veri yok; her alan resmi/yetkili bir kaynaktan üretilir,
her elle düzeltme kaynağı ve gerekçesiyle kayıtlıdır, her yamada otomatik kontrol edilir.

Bulgu (2026-12-02, Data Dragon 16.23.1 ile denetim): şampiyon listesi tam (173/173), ama skin serilerinde çok sayıda eksik/fazla üye var
(ör. Spirit Blossom'da Sona/Volibear/Yunara eksik, Battle Academia'da Kayn eksik). Zeri'nin kış skini "Winter Wonder"dır, "Winterblessed" değildir.

| Alan | Kaynak (ücretsiz) | Not |
|---|---|---|
| Şampiyon listesi, rol (`tags`), kaynak (`partype`), saldırı menzili | Riot **Data Dragon** (resmi CDN, anahtarsız) | Rol = Riot'un resmi sınıfları. Menzil: `attackrange` eşiği + çift formlu şampiyonlar için kayıtlı istisna |
| Skin serileri | **CommunityDragon** oyun verisi (`skinlines.json`, `skins.json`; istemciden çıkarılmış) | İsim tahmini yok; skin'in resmi seri kimliği kullanılır |
| Bölge (faction) | Riot **Universe** (resmi lore sitesi) | |
| Tür, cinsiyet, çıkış yılı | League of Legends Wiki (CC BY-SA → krediler sayfasında atıf) | Çıkış tarihi yamadan doğrulanır |
| Mekanikler (Knockup, Stun, Charm…) | Wiki yetenek verisi + **yazılı tanımlar** (`packages/pack-lol/MECHANICS.md`) | Her mekanik için "sayılır/sayılmaz" kuralı; tartışmalı durumlar override dosyasında gerekçeli |

**Kullanıcı kararları (2026-12-02):**
- Roller = Riot'un resmi sınıflandırması (Data Dragon `tags`), birebir.
- Skin serisi kriteri, aynı ana serinin tüm alt serilerini/varyantlarını kapsar (ör. K/DA = K/DA + K/DA ALL OUT; Star Guardian dalgaları; Prestige varyantları).
  Adı benzeyen ama farklı seriler ayrı kalır (Winterblessed ≠ Winter Wonder).
- "Dragonslayer" kriteri: adı aynı kalır, sadece adı "Dragonslayer" ile başlayan skinler (CDragon "Dragon World" serisinin alt kümesi; kayıtlı istisna).
- Bölge: Riot Universe resmi bölgesi + resmi Riot hikayesinde açıkça geçen ikinci bölge (kaynak URL'siyle override). Kaynaksız çoklu bölge kaldırılır.
- Menzil: oyunun resmi Melee/Ranged sınıfı; form değiştiren 5 şampiyon (Jayce, Nidalee, Elise, Gnar, Kayle) ikisinde de.
- Kaynak: Mana→Mana, Energy→Energy, diğerleri→Manaless. Çıkış yılı: LoL Wiki çıkış tarihi.
- Tür, cinsiyet, mekanikler: yazılı tanımlar + şampiyon başına kaynaklı elle liste; kullanıcı örneklem kontrolü yapar, sonra uygulanır.

- [x] `npm run data:sync`: kaynakları çeker, pack-lol JSON'larını yeniden üretir, mevcut veriyle **fark raporu** çıkarır (`docs/data-report.md`)
- [x] `scripts/data/overrides.json` (6 kayıt: Dragonslayer + 5 çift form): her elle düzeltme `{alan, değer, kaynak URL, gerekçe}` ile; gerekçesiz override yasak (test kırılır)
- [x] (otomatik alanlar, 35030a3: roller, skin serileri, menzil, yıl, kaynak, resmi bölge) Fark raporu kullanıcıya özetlenir → onaydan sonra uygulanır, `golden:write` (kriter listesi değişmediği sürece günlük tahtalar DEĞİŞMEZ)
- [x] Veri testleri (pack-lol 27 test): her kriterin en az N şampiyonu var, her şampiyonun her alanı dolu, override'ların kaynağı var
- Kullanıcı tanım kararları (2026-12-02): Knockup = her zorla yer değiştirme (havaya kaldırma, geri itme, çekme); Dash = blink ve geri tepme dahil (harita çapı ışınlanma hariç); eski insan ölümsüzler sadece Undead/Spirit; lore'da türü bilinmeyen 4 şampiyon (Jax, Rammus, Shaco, Zyra) hiçbir tür kriterine uymaz. Diğer tanımlar MECHANICS.md taslağındaki gibi kabul edildi
- [x] Elle kaynaklı liste (ikinci bölgeler, tür, cinsiyet, mekanikler) uygulandı (419ef52). Blind = görüş daraltma dahil (4). Knockup etiketi "Knockup / Knockback" (5f9b3ea). Bölge kriterleri şu an tek resmi bölgeyle küçüldü (Bandle City 7, Targon 7)
- [x] Otomatik tazelik: GitHub Actions (ücretsiz) her gün yeni yama var mı bakar, varsa `data:sync` çalıştırıp fark varsa PR/issue açar
- ~~Oyuncu geri bildirimi ("Bence bu doğru")~~: eklendi, sonra kullanıcı kararıyla tamamen kaldırıldı (2026-12-02; tablo 003 migration ile düşürüldü)
- [ ] Yanlış cevapta neden gösterimi (ör. "Zeri'nin Winterblessed skini yok; kış skini: Winter Wonder") — Faz 3'te arayüz

> **Kapsam kuralı (2026-12-02, kullanıcı):** Hedef sorunsuz çalışan siteyi canlıya almak. İstenmeyen ekstra özellik eklenmez; yalnızca hata, güvenlik, hukuk ve deploy işleri. Ekstra fikirler önce kullanıcıya sorulur.

### Faz 3: Yayın öncesi düzeltmeler
- [x] CSP'yi aç: inline script/handler'ları dosyalara taşı (frontend), helmet CSP + origin whitelist (backend)
- [x] `TRUST_PROXY` (Render arkasında doğru IP ile rate limit)
- [x] `TRANSLATIONS` "True Damage" çift anahtarı, `public/app.js` 38 lint hatası
- [x] Riot feragat footer'ı, Gizlilik Politikası & Kullanım Şartları sayfaları (⚠️ `[CONTACT_EMAIL]` yer tutucusu yayından önce doldurulmalı)
- [x] PWA ikonları (192/512), OG/Twitter meta + paylaşım görseli (Riot görseli olmadan)
- Kota-39 hatası (§2 #15): kullanıcı kararı "dokunma" (2026-12-02). Tahta sadece sunucuda üretildiği için tarayıcı farkı oyuncuya yansımaz

### Faz 4: Canlıya alma (sıfır maliyet)
- [ ] GitHub özel repo, `data-freshness` workflow'u aktif
- [ ] Neon şifresini yenile, `db:migrate` canlı DB'de
- [x] Yük testi (docs/load-test.md): Render Free tahmini ~500-1500 eşzamanlı oyuncu; darboğaz tahta üretimi (~40 ms/oyun, ani yeni oyun dalgasında çökme). Kullanıcı kararı: şimdilik yalnızca sıkıştırma+önbellek düzeltildi; tahta havuzu ve giriş kontrolü yapılmadı
- [x] Ayrı origin hazırlığı: Cloudflare Pages istemci (config.js, _headers, _redirects, vendor socket.io, uyanma bandı) + Render sunucu (CORS, render.yaml, migrate on boot)
- [ ] Cloudflare Pages kurulumu: `config.js` serverOrigin, `_headers` SERVER_HOST, og:image mutlak URL
- [ ] render.yaml NODE_VERSION (22) ile .nvmrc (26) uyumu: Render 26 destekliyorsa 26 yap, yoksa testleri 22'de çalıştır
- [ ] Render Free (web + socket aynı servis, `*.onrender.com`), env değişkenleri, `/healthz` health check. Not: boşta uyur, ilk açılış ~30-50 sn
- [ ] `og:image`/`twitter:image` mutlak URL (alan adı belli olunca)
- [ ] UptimeRobot (ücretsiz) izleme
- [ ] Canlı adreste uçtan uca deneme (solo, daily, friend, online), sonra yayın

### Ertelenenler (yayından sonra, kullanıcı isterse)
- Vite + `app.js` modüllere bölme, game-core'u istemcide kullanma (solo modlar istemcide), i18n JSON
- Yanlış cevapta neden gösterimi, reconnect UI iyileştirmesi
- Sentry, analitik, yük testi, kapalı beta
- Riot Developer Portal başvurusu → reklam (çerez/rıza banner'ı ile), streak, paylaşım kartı, ELO, orijinal tema paketi, topluluk

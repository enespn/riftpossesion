# Güvenlik Denetimi (yayın öncesi)

Tarih: 2026-12-03. Kapsam: sunucu (Express + Socket.IO + Postgres katmanı), ayarlar, bağımlılıklar, istemcinin
salt okunur incelemesi. Testler yalnızca `STORAGE=memory`, 3000 dışı portta ve geçici bir `SESSION_SECRET` ile yapıldı;
gerçek veritabanına dokunulmadı.

Özet: Kritik ve Yüksek seviye bulgu yok. 3 Orta bulgudan 1'i düzeltildi, 2'si açık (karar gerekiyor). Düşük bulguların
çoğu düzeltildi ya da kabul edildi.

## Sonuç tablosu

| # | Madde | Sonuç |
|---|---|---|
| 1 | Token / kimlik | GEÇTİ |
| 2 | Girdi doğrulama | GEÇTİ (2 küçük düzeltme) |
| 3 | Yetki / oyun bütünlüğü | GEÇTİ |
| 4 | DoS / kaynak | BAŞARISIZ idi, düzeltildi (1 açık risk) |
| 5 | HTTP sertleştirme | GEÇTİ (1 küçük düzeltme) |
| 6 | Sır / log | GEÇTİ |
| 7 | Yapılandırma | GEÇTİ |
| 8 | Bağımlılıklar | GEÇTİ |
| 9 | İstemci incelemesi | GEÇTİ (öneriler var) |

## Kanıtlar (kısa)

1. Token: 11 farklı bozuk token (imzası değişmiş, kesik, boş, 5000 karakter, başka kimlik, fazladan nokta, null bayt,
   100 KB başlık) REST'te 401/431 aldı. Socket el sıkışmasında bozuk token hata vermez, oyuncu anonim sayılır (tasarım gereği,
   günlük modu oynayamaz). İmza karşılaştırması `crypto.timingSafeEqual` ile, uzunluk önceden kontrol ediliyor. Silinmiş oyuncunun
   token'ı REST'te 401, socket'te anonim. Takma ad: 1-16 karakter, kontrol/sıfır genişlik/yön değiştirme karakterleri reddedilir,
   SQL benzeri metinler zaten uzunluk ya da boşluk kuralıyla düşer; veritabanı sorguları parametrelidir.
2. Girdi: bozuk JSON 400, 5 KB gövde 413 (sınır 2 KB), `__proto__`/`constructor` anahtarları `Object.prototype`'ı kirletmedi,
   yanlış content-type kabul edilip boş sayılıyor (zararsız), `date=` içine SQL metakarakterleri 400. Socket: 15 olay adı x 21 bozuk
   yük (273 emit; null, dizi, dev metin, yanlış tip, `__proto__`) sunucuyu çökertmedi, hata metni ya da stack izi sızmadı. 20 KB'lık
   yük bağlantıyı kopardı (`maxHttpBufferSize` 16 KB).
3. Yetki: üye olmayan, izleyici ve sırası olmayan oyuncunun hamlesi/ayarı etkisiz ya da `NOT_YOUR_TURN`. Olmayan hex `HEX_NOT_FOUND`,
   oyun bitince hamle `GAME_OVER`, oyun başladıktan sonra ayar `SETTINGS_LOCKED`, oyun bitmeden rematch yok sayılıyor.
   Günlük mod: aynı oyuncudan eşzamanlı iki başlatma, yalnızca biri geçti (diğeri `DAILY_ALREADY_PLAYED`), oyundan çıkıp
   tekrar denemek de reddedildi. `POST /api/leaderboard/daily` 410. Oda kodu uzayı 32^6 (yaklaşık 1,07 milyar); tek bağlantıdan
   200 deneme 1,7 sn'de yapıldı, 30 hatalı denemeden sonra bağlantı kesildi.
5. HTTP: CSP, `nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options`, HSTS (`max-age=31536000; includeSubDomains`) gönderiliyor,
   `x-powered-by` yok. CORS: listede olmayan origin, `Origin: null` ve `game.example.com.evil.com` türü taklitler hem REST hem
   socket'te 403/reddedildi. 18 dizin gezinme denemesi (`..%2f`, `%2e%2e`, `/.env`, `/.git/config`, `/package.json`, `/apps/...`)
   hiçbir gerçek dosyayı döndürmedi (hepsi `index.html` düşüşü). Yalnızca `public/` sunuluyor. Hata yakalayıcı üretimde yalnızca
   `{"error":"BAD_REQUEST"}` / `INTERNAL_ERROR` döndürüyor.
6. Log: Authorization başlığı ve sorgu metni loglanmıyor; token imzası ve `SESSION_SECRET` loglarda 0 kez geçti. Bilerek
   geçersiz bir `DATABASE_URL` ile başlatınca hata `getaddrinfo ENOTFOUND ***` olarak maskelenmiş geldi; kullanıcı adı, parola
   ve ana makine adı çıkmadı.
7. Yapılandırma: üretimde `SESSION_SECRET` yoksa, 16 karakterden kısaysa ya da `CORS_ORIGIN` içinde `*` varsa sunucu başlamıyor.
   `render.yaml` içinde sır yok (`sync: false`). Workflow izinleri `contents: read`, `issues: write`, yalnızca yerleşik token.
8. `npm audit --omit=dev`: 0 açık. `npm ci --dry-run` temiz. Doğrudan çalışma zamanı bağımlılıkları: express 4.22, socket.io 4.x,
   helmet 8, zod 4, pg 8, pino 10, cors, compression, express-rate-limit 8. Terk edilmiş paket yok.

## Bulgular

| Önem | Bulgu | Durum |
|---|---|---|
| Orta | Tek IP'den bağlantı sınırı yoktu: tek makine 800 soket açıp oda kurunca sunucu gecikmesi 2,6 sn'ye çıktı ve bellek 70 MB'tan 190 MB'a şişti. Artık IP başına en fazla 40 eşzamanlı soket (`MAX_SOCKETS_PER_IP`); aynı test 40 bağlantıda gecikme 186 ms. | Düzeltildi |
| Orta | Misafir token'ı süresiz geçerli ve tarayıcıda saklı. Temizleyen ya da yeni misafir açan, günlük modu tekrar oynayabilir (IP başına dakikada 5 yeni misafir sınırı var). Bilinen sorun (ROADMAP #18), kalıcı çözüm hesap bağlama gerektirir. | Açık, karar gerekiyor |
| Orta | `maxRooms` 5000 idi; dolunca bellek Render Free'nin 512 MB'ını aşabilirdi. Varsayılan 2500'e indirildi (`MAX_ROOMS` ile değiştirilebilir). Ölçüm: 2500 oda doluyken RSS tepe 342 MB (dolum sırasında), dolu halde ortalama 211 MB, tepe 301 MB; `--max-old-space-size=400` ile tepe 216 MB. 2501. oda `SERVER_BUSY` alıyor, boşalan odalar kapasiteyi geri veriyor. Ayrıntı: `docs/load-test.md` bölüm 10. | Düzeltildi |
| Düşük | Bilinmeyen `/api/...` adresi Express'in HTML hata sayfasını döndürüyordu. Artık JSON `{"error":"NOT_FOUND"}`. | Düzeltildi |
| Düşük | Liderlik tablosu `date=2026-13-45` gibi imkansız tarihleri kabul ediyordu (zararsız, boş liste). Artık 400. | Düzeltildi |
| Düşük | Süreç düzeyinde `unhandledRejection`/`uncaughtException` yakalayıcısı yoktu; unutulmuş bir hata tüm oyunları düşürebilirdi. Eklendi: reddedilen söz loglanır, yakalanmamış istisnada günlük koşular kapatılıp süreç çıkar (Render yeniden başlatır). | Düzeltildi |
| Düşük | `scripts/load/results/prof1500.json` yerel Windows yolunu (kullanıcı adı dahil) içeriyordu. Dosya temizlendi; sonuç yazan 3 script artık mutlak yol, ev dizini ve kullanıcı adını siler (`scrubLocalPaths`). Git geçmişinde commit `6bc9769` hâlâ eski halini içeriyor, geçmiş yeniden yazılmadı. Uzak depoya ilk gönderimden önce geçmişi sıkıştırmak (squash) kullanıcı kararı. Diğer sonuç dosyaları ve `docs/load-test.md` temiz. | Düzeltildi (geçmiş: açık) |
| Düşük | Misafir kopunca (anonim, token'sız) rakip forfeit almıyor (CLAUDE.md bilinen #3). | Kabul edildi |
| Düşük | Takma ad `<`, `>` gibi karakterler içerebilir. Sunucu olduğu gibi saklar; istemci `escapeHtml` ile basıyor (liderlik tablosu doğrulandı), CSP de satır içi script'i engelliyor. | Kabul edildi |
| Düşük | Paylaşım bağlantısındaki skor/`p1`/`p2` değerleri imzasız, biri sahte sonuç linki üretebilir. Metinler kaçışlanarak basılıyor, sadece sosyal sahtecilik. | Kabul edildi |
| Düşük | Cloudflare Pages `public/_headers` dosyasında HSTS ve `Permissions-Policy` yok (sunucu tarafında helmet gönderiyor). `public/` değişikliği gerektirdiği için dokunulmadı. Öneri: `Strict-Transport-Security: max-age=31536000` eklemek. | Açık (küçük) |
| Düşük | Neon bağlantı adresinde `sslmode=require` kullanılıyor; `pg` gelecekteki sürümde anlamı zayıflayacak (çalışma anında uyarı veriyor). Öneri: adrese `sslmode=verify-full` yazmak. | Açık (küçük) |
| Düşük | Express 4 bakım modunda (güvenlik yamaları geliyor, 5 sürümü çıktı). Şimdilik güvenli, ilerde 5'e geçiş planlanmalı. | Kabul edildi |
| Düşük | Üretimde `CORS_ORIGIN` boş bırakılırsa yalnızca localhost'a izin verilir (güvensiz değil, ayrı alan adındaki istemci bağlanamaz). Render ortam değişkeninin girildiğinden emin olun. | Kabul edildi |
| Düşük | Bir friend odasına kod bilen sınırsız izleyici girebilir; IP sınırı bunu bağlıyor, kod tahmini pratikte imkansız (1 milyar kod, saniyede 1 deneme, oda sayısı en çok 2500). | Kabul edildi |

## Yapılan değişiklikler (dosyalar)

- `apps/server/src/socket/ipLimit.js` (yeni) ve `socket/index.js`: IP başına eşzamanlı soket sınırı; `TRUST_PROXY` kadar sağdan `X-Forwarded-For` okur, soldaki istemci uydurması yok sayılır.
- `apps/server/src/config.js`, `.env.example`: `MAX_SOCKETS_PER_IP` (varsayılan 40). Render'da `TRUST_PROXY=1` şart (zaten `render.yaml`'da), yoksa herkes tek IP görünür.
- `apps/server/src/config.js`, `.env.example`: `MAX_ROOMS` (varsayılan 2500, pozitif tam sayı); testler `security.test.js` içinde. Ölçüm betiği `scripts/load/fill-rooms.js`.
- `apps/server/src/app.js`: bilinmeyen `/api` için JSON 404.
- `apps/server/src/socket/validators.js`: takvimde olmayan tarihler 400.
- `apps/server/src/index.js`: süreç düzeyinde son çare yakalayıcılar.
- `apps/server/test/security.test.js`: yukarıdakiler için regresyon testleri.
- `scripts/load/*`: yük testi sonuç dosyalarında yerel yol temizliği; yük testi sunucusu artık IP sınırını devre dışı bırakıyor.

## Frontend etkisi

- Soket reddi: IP sınırı aşılırsa istemci `connect_error` (mesaj `TOO_MANY_CONNECTIONS`) alır. İstemcinin bunu "çok fazla açık sekme/bağlantı" gibi göstermesi ve sonsuz hızlı yeniden denememesi iyi olur (isteğe bağlı).
- `public/_headers` için HSTS önerisi yukarıda.

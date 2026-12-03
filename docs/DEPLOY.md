# Yayına Alma Rehberi (Render + Cloudflare Pages + Neon, hepsi ücretsiz)

Adlar sabit:

- Site: https://riftpossesion.pages.dev (Cloudflare Pages)
- Sunucu: https://riftpossession-server.onrender.com (Render, bölge Frankfurt)
- Veritabanı: Neon (AWS eu-central-1), zaten oluşturulmuş olmalı

Kural: Şifre, bağlantı adresi (DATABASE_URL) ve SESSION_SECRET değerlerini asla sohbete, e-postaya ya da GitHub'a yapıştırma.
Yalnızca Render panelindeki ilgili kutuya yaz.

## 1. Kodu GitHub'a gönder

1. https://github.com adresinde hesabına gir, sağ üstte `+` > `New repository`.
2. Ad: `rift-possession` (istersen başka). `Private` seçebilirsin (Render ve Cloudflare özel repoyu da okuyabilir). README, .gitignore, lisans ekleme (kutuları boş bırak). `Create repository`.
3. Açılan sayfada "…or push an existing repository" altındaki iki satırı kopyala. Proje klasöründe terminal aç ve çalıştır:
   ```
   git remote add origin https://github.com/<kullanici>/rift-possession.git
   git push -u origin main
   ```
4. `.env` dosyası `.gitignore`'da olduğu için gitmez. GitHub'da repo sayfasında `.env` dosyasının görünmediğini kontrol et.

## 2. Render: sunucuyu kur (Blueprint)

1. https://render.com > `Get Started` > `GitHub ile giriş`. Kart istemez, `Free` planı seç.
2. Sol üst `New +` > `Blueprint`. GitHub'ı bağla (`Connect GitHub`), repoya erişim ver, `rift-possession` reposunu seç > `Connect`.
3. Render `render.yaml` dosyasını okur ve `riftpossession-server` servisini (Free, Frankfurt) gösterir. Senden 3 değer ister:
   - `CORS_ORIGIN`: `https://riftpossesion.pages.dev`
   - `DATABASE_URL`: Neon'dan al. https://console.neon.tech > projen > `Dashboard` > `Connect` düğmesi. "Connection pooling" kutusunu AÇIK yap (adres içinde `-pooler` geçer). Gösterilen adresi (`postgresql://...sslmode=require`) kopyala, Render'daki kutuya yapıştır. Parola için "Show password" gerekebilir.
   - `SESSION_SECRET`: Terminalde `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` çalıştır, çıkan 64 karakteri kutuya yapıştır. Bir yere not etme, kaybolursa yenisini üretmen yeterli (herkes yeniden misafir olur).
4. `Deploy Blueprint` / `Apply`. İlk kurulum birkaç dakika sürer. Loglarda `migrations` satırları ve "listening" görünmeli.
5. Render panelinde servis adının `riftpossession-server` ve adresin `https://riftpossession-server.onrender.com` olduğunu doğrula. Farklıysa (ad alınmışsa) bana söyle, istemci ayarı değişir.

Not: Free planda sunucu 15 dk istek gelmezse uyur, ilk istekte ~30-60 sn'de uyanır (istemcide "sunucu uyanıyor" bandı vardır). UptimeRobot bunu azaltır (bölüm 5).

## 3. Cloudflare Pages: siteyi kur

1. https://dash.cloudflare.com > giriş/kayıt (kart istemez). Sol menü `Workers & Pages` > `Create` > `Pages` sekmesi > `Connect to Git`.
2. GitHub'ı bağla, `rift-possession` reposunu seç > `Begin setup`.
3. Ayarlar:
   - Project name: `riftpossesion` (adres `riftpossesion.pages.dev` olur)
   - Production branch: `main`
   - Framework preset: `None`
   - Build command: boş bırak
   - Build output directory: `public`
4. `Save and Deploy`. 1 dakikada biter.
5. İstemcinin sunucuyu bulması için `public/config.js` içindeki `serverOrigin` değeri `https://riftpossession-server.onrender.com` olmalı; `public/_headers` dosyasındaki `SERVER_HOST` yeri de `riftpossession-server.onrender.com` olmalı (bu iş frontend tarafında yapılır, değişiklik main'e gelince Pages otomatik yeniden yayınlar).

## 4. Yayın sonrası kontrol

Tarayıcıda sırayla aç:

1. https://riftpossession-server.onrender.com/ping  → `{"ok":true}` görmelisin (veritabanına dokunmaz).
2. https://riftpossession-server.onrender.com/healthz  → `{"ok":true,"db":"up"}` görmelisin. `db` `down` ise DATABASE_URL yanlıştır (bölüm 6'daki gibi güncelle). `memory` yazıyorsa DATABASE_URL hiç girilmemiştir.
3. https://riftpossesion.pages.dev aç, `Solo` modunda bir oyun başlat, birkaç hamle yap, oyunu bitir. Skor ekranı gelmeli.
4. Günlük mod ve sıralama sayfasını aç; hata bandı çıkmamalı.
5. Sorun varsa tarayıcıda F12 > Console'da kırmızı hatalara bak. "CORS" geçiyorsa Render'daki `CORS_ORIGIN` değerinin tam `https://riftpossesion.pages.dev` (sonda `/` yok) olduğunu doğrula.

## 5. UptimeRobot (sunucuyu uyanık tutma ve çökme uyarısı)

1. https://uptimerobot.com > `Register for FREE` (kart istemez).
2. `+ New monitor`:
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `Rift server`
   - URL: `https://riftpossession-server.onrender.com/ping`
   - Monitoring Interval: `5 minutes`
   - Alert contacts: e-posta adresini işaretle (yoksa `Add alert contact` ile ekle)
3. `Create Monitor`. Sunucu çökerse e-posta gelir.
4. `/healthz` yerine `/ping` kullan: `/healthz` veritabanını sorgular ve Neon ücretsiz hesabının hesaplama kotasını boşuna yer.

## 6. Neon parolasını güvenli değiştirme (rotasyon)

Parola sızdı sanıyorsan ya da düzenli yenilemek istersen:

1. Neon konsolu > projen > `Branches` > `main` > `Roles` > kullanıcının yanındaki `...` > `Reset password`. Yeni parola ekranda bir kez görünür.
2. `Dashboard` > `Connect` (pooling açık) ile YENİ bağlantı adresini kopyala.
3. Render > `riftpossession-server` > `Environment` > `DATABASE_URL` > düzenle > yeni adresi yapıştır > `Save, rebuild, and deploy`.
4. Dağıtım bitince `/healthz` adresinin `"db":"up"` döndüğünü kontrol et.
5. Eski parola artık çalışmaz. Yerelde `.env` kullanıyorsan oradaki DATABASE_URL'i de güncelle. Sohbete ya da GitHub'a yapıştırma.

SESSION_SECRET değiştirmek istersen aynı yerde değiştir; tüm misafir token'ları geçersiz olur (oyuncular yeniden misafir olur, günlük mod kayıtları DB'de kalır).

## 6b. Yönetici istatistik paneli (ADMIN_TOKEN)

Anonim ziyaret/süre istatistiklerini yalnızca sen görürsün. Render > `riftpossession-server` > `Environment` > `Add Environment Variable`:
- `ADMIN_TOKEN`: Terminalde `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` ile 48 karakterlik değer üret, kutuya yapıştır. En az 24 karakter olmalı; boş/kısa ise yönetici adresleri 404 verir (özellik kapalı).
- Bu değer panelde giriş şifrendir. Bir parola yöneticisine kaydet, sohbete/GitHub'a yapıştırma. Değiştirmek için aynı yerde yenisini yaz.
- Veri 5 dakikada bir toplu olarak Neon'a yazılır (veritabanını sürekli uyanık tutmaz), 90 günden eski kayıtlar silinir. IP, çerez veya tarayıcı bilgisi saklanmaz.
- Kaba kuvvet koruması: bir IP'den 24 saatte en fazla 3 başarısız giriş denemesi; sonrasında o IP 429 alır (doğru token yine geçer). Sayaç bellekte tutulur, Render yeniden başlatma/dağıtımda sıfırlanır; IP kaydedilmez. Kendi yanlış denemelerinle kilitlenirsen doğru token'la girebilirsin.
- İlk dağıtımda `004_analytics.sql` migration'ı açılışta otomatik çalışır.

## 7. Kötü bir dağıtımı geri alma

Render (sunucu):
1. Render > `riftpossession-server` > `Events` (ya da `Deploys`) sekmesi.
2. Çalışan eski bir başarılı dağıtımı bul > yanındaki `...` > `Rollback to this deploy` (varsa) ve onayla. Sunucu birkaç dakikada eski sürüme döner.
3. Kalıcı çözüm için GitHub'da kötü commit'i `git revert <commit>` ile geri al ve `git push`. Aksi halde bir sonraki push yeniden kötü kodu yayınlar. Hızlı durdurmak için panelde `Settings` > `Auto-Deploy` > `No` yapıp düzelince `Yes`'e çevirebilirsin.
4. Not: Veritabanı değişiklikleri (migration) geri alınmaz. Bu yüzden şema değişen dağıtımlardan önce bana haber ver.

Cloudflare Pages (site):
1. Cloudflare > `Workers & Pages` > `riftpossesion` > `Deployments`.
2. Eski, başarılı bir dağıtımın yanındaki `...` > `Rollback to this deployment` (ya da `Promote to production`). Site saniyeler içinde eski sürüme döner.
3. Yine kalıcı çözüm için kötü commit'i `git revert` ile geri al ve push et.

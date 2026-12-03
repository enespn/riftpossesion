# Yük testi: Render Free üzerinde kaç oyuncu kaldırır?

Tarih: 2026-12-02. Bu doküman sadece ölçüm içerir. Ürün koduna dokunulmadı, hiçbir düzeltme uygulanmadı.
Tüm komutlar ve ham sonuçlar `scripts/load/` altında duruyor (sonuçlar `scripts/load/results/*.json`).

## 1. Kısa sonuç

- Bu bilgisayarda sunucu, 3000 eşzamanlı oyuncuyu (50% arkadaş odası, 30% solo, 20% boşta) çökmeden taşıdı:
  hiç bağlantı kopmadı, hiç hata yok, RAM tepe noktası 290 MB.
- Ama Render Free'nin CPU'su çok küçük (0.1 CPU). Orada belirleyici olan RAM değil **CPU**.
  Tahmini kapasite: **yaklaşık 500 ile 1500 eşzamanlı oyuncu, en olası değer ~1000** (belirsizlik payı büyük, bkz. bölüm 6).
- Sunucunun CPU'sunun yaklaşık **%72'si tek bir işe gidiyor: yeni oyun açılırken tahta üretimi** (`generateBoard`, ~40 ms).
  Hareket işleme (`validateMove + applyMove`) 0.09 ms, yani önemsiz. En büyük kazanç bu tek fonksiyonu ucuzlatmakta.
- Aynı anda çok sayıda yeni oyun başlarsa (dakikalar içinde yavaş yavaş değil, saniyeler içinde) sunucu kilitleniyor ve bağlantılar kopuyor.
- Statik dosyalar (sayfa, JS, CSS, resimler) da aynı küçük CPU'yu yiyor: bir ziyaretçi lobide 446 KB, bir oyun oynayınca ~1.7 MB indiriyor.
  Bunları Cloudflare Pages'e taşımak CPU'dan ve çıkış trafiğinden büyük pay kurtarır.

## 2. Yöntem

Sunucu ayrı bir süreçte, gerçek kodla (`apps/server/src/index.js`) şu ayarlarla çalıştırıldı:
`STORAGE=memory`, `NODE_ENV=production`, `DATABASE_URL` boş, port **3101** (3000'e dokunulmadı), sahte tek kullanımlık `SESSION_SECRET`.
Gerçek veritabanına hiçbir şey yazılmadı. Log seviyesi varsayılan (info), çıktı dosyaya yazıldı.

Yük üreteci (`scripts/load/worker.js`) ayrı süreçlerde (4 işçi) çalıştı ve `socket.io-client` ile gerçek oyuncu gibi davrandı:

| Grup | Oran | Davranış |
|---|---|---|
| Arkadaş odası çifti | %50 | Biri `createRoom`, diğeri `joinRoom` yapar. Sırası gelince tahtadan boş bir hex seçer, oyun kurallarına göre **%70 doğru / %30 yanlış** şampiyon yollar. Düşünme süresi 3 ile 8 sn. Oyun bitince `requestRematch` ile yeni oyun. %10 çiftte bir oyuncu hiç oynamaz (tur zamanlayıcısının doğruluğunu ölçmek için) |
| Solo | %30 | `joinRoom {mode:'solo'}`, 3 ile 8 sn'de bir hamle, bitince rematch |
| Boşta | %20 | Sadece bağlı soket (lobi/menü) |

Kademeler: 50, 100, 200, 400, 800, 1500, 3000 oyuncu. Her kademede yeni oyuncular **saniyede 20** hızla eklendi (ramp), sonra 60 sn tutuldu.
Ölçüm penceresi: ramp bittikten 10 sn sonra başlayan son 50 sn. Ramp sırasındaki CPU ayrıca raporlandı (yeni oyun açılışlarının maliyeti orada görünüyor).

Ne kullanıldı ve ne değiştirilmedi:

- Yeni bağımlılık eklenmedi. Sadece mevcut devDependency `socket.io-client` kullanıldı.
- Ürün koduna dokunulmadı. Sunucu içi ölçüm için `scripts/load/probe.js` adlı **sadece test için** bir ön yükleme dosyası var
  (`node -r scripts/load/probe.js ...`). `LOAD_PROBE_FILE` ortam değişkeni yoksa hiçbir şey yapmaz. Herkese açık endpoint yok. 5 sn'de bir
  CPU, RAM ve olay döngüsü gecikmesini dosyaya yazar.
- Rate limit gevşetilmedi. Soket limitleri **soket başınadır**, tek IP'den gelen 3000 bağlantı onları tetiklemez. HTTP limitleri (IP başına) sadece REST için ve
  oyuncular anonim (token'sız) bağlandığı için kullanılmadı. Bu yüzden `daily_solo` test edilmedi (token ister, `POST /api/player` IP başına dakikada 5).
- Test edilmeyenler: gerçek veritabanı (Postgres) yazmaları, yeniden bağlanma fırtınası, gerçek tarayıcılar, internet gecikmesi, TLS (Render bunu ön tarafta yapar).

## 3. Makine uyarısı (önemli)

Ölçüm yapılan makine: **AMD Ryzen 5 3500U** (dizüstü, 4 çekirdek / 8 mantıksal, 6.9 GB RAM, Windows 11, Node v26.14.0).
Yük üreteci ve sunucu **aynı makinede** çalıştı (üreteci CPU'su çok düşüktü: en fazla tek çekirdeğin %4.7'si, üreteç olay döngüsü gecikmesi p99 en çok 23 ms, yani üreteç darboğaz olmadı).
Render'ın 0.1 CPU'su bu çekirdekle birebir kıyaslanamaz: Render'ın işlemcisi daha yavaş ya da daha hızlı olabilir, ayrıca 0.1 CPU "çekirdeğin %10'u kadar süre kotası" demektir.
Windows zamanlayıcı çözünürlüğü yaklaşık 15 ms olduğu için olay döngüsü gecikme tablosunda boşta bile ~6 ms ortalama görünür. Mutlak değerlerden çok **kademeler arası artışa** bakın.
Aşağıdaki "Render'a çeviri" bölümü bu belirsizliği aralıkla gösterir.

## 4. Ölçümlerin anlamı (tek cümleyle)

- **CPU %**: Sunucunun tek bir işlemci çekirdeğinin yüzde kaçını kullandığı (%100 = çekirdek tamamen dolu).
- **RSS**: İşletim sisteminin sunucu sürecine ayırdığı toplam RAM (Render'da sınır 512 MB).
- **Heap**: Bunun içinde sadece JavaScript nesnelerinin tuttuğu kısım (oyun odaları, tahtalar).
- **Olay döngüsü gecikmesi (lag)**: Node tek iş parçacığında çalışır; bir işin sırasını beklerken geçen ek süre. Yüksekse herkes yavaşlar.
- **Hamle gecikmesi**: Oyuncu `submitMove` gönderdikten sonra `moveSuccess` ya da `hexVibrate` cevabını alana kadar geçen süre. p50 = tipik, p95 = 100 hamleden 95'i bundan hızlı, p99 = en yavaş %1 sınırı.
- **Tur zamanlayıcı sapması**: Süresi dolan turun, sunucunun söylediği bitiş anından ne kadar sonra fiilen geçtiği.
- **Ramp CPU**: Yeni oyuncular gelirken (oda ve tahta oluştururken) CPU. Oyun sırasındaki sakin dönemden çok farklı olabilir.

## 5. Sonuçlar

### 5.1 Ana kademeler (saniyede 20 yeni oyuncu)

Sunucu CPU ve bellek (ölçüm penceresi), bağlantılar ve hatalar:

| Oyuncu | Bağlı | CPU ort / tepe % | Ramp CPU ort / tepe % | RSS ort / tepe MB | Heap tepe MB | Lag p99 ort / maks ms | Hata, kopma |
|---|---|---|---|---|---|---|---|
| 50 | 50 | 0.3 / 1.0 | 34.6 / 34.6 | 83.7 / 111.1 | 26.3 | 8 / 14 | 0, 0 |
| 100 | 100 | 0.3 / 1.0 | 17.5 / 17.5 | 98.5 / 105.2 | 30.9 | 9 / 21 | 0, 0 |
| 200 | 200 | 1.3 / 2.5 | 36.2 / 36.2 | 84.5 / 90.3 | 27.6 | 10 / 100 | 0, 0 |
| 400 | 400 | 2.8 / 5.6 | 39.1 / 41.3 | 103.6 / 118.6 | 38.5 | 18 / 116 | 0, 0 |
| 800 | 800 | 5.6 / 11.2 | 41.4 / 43.8 | 129 / 161 | 57.9 | 36 / 108 | 0, 0 |
| 1500 | 1500 | 10.7 / 14.4 | 49.4 / 53.5 | 212.5 / 218.8 | 95.8 | 51 / 85 | 0, 0 |
| 3000 | 3000 | 26.5 / 37.2 | 57.9 / 65.8 | 268.1 / 290.4 | 164.2 | 68 / 137 | 0, 0 |

Hamle gecikmesi ve oyun akışı (aynı kademeler):

| Oyuncu | Hamle/sn | p50 ms | p95 ms | p99 ms | Maks ms | Başlayan / biten oyun (kademe boyunca) | Tur sapması p50 / p95 / maks ms (örnek) |
|---|---|---|---|---|---|---|---|
| 50 | 5.0 | 1.3 | 1.7 | 2.2 | 2.8 | 39 / 0 | ölçülemedi |
| 100 | 10.3 | 1.1 | 1.6 | 2.1 | 2.7 | 41 / 0 | ölçülemedi |
| 200 | 19.2 | 1.0 | 2.0 | 30.2 | 56.2 | 102 / 22 | 0 / 12 / 12 (2) |
| 400 | 39.5 | 0.9 | 2.4 | 49.4 | 126 | 198 / 39 | 13 / 15 / 15 (4) |
| 800 | 78.2 | 1.0 | 10.1 | 63.3 | 137.6 | 397 / 82 | 23 / 30 / 30 (17) |
| 1500 | 145.7 | 1.2 | 36.4 | 61.6 | 86.7 | 798 / 238 | 11 / 38 / 44 (37) |
| 3000 | 285.4 | 1.9 | 64.1 | 96.3 | 162 | 2007 / 836 | 9 / 47 / 74 (95) |

Notlar:

- Her kademe ayrı bir sunucu başlatmadan, öncekinin üstüne oyuncu ekleyerek yapıldı (kademe 3000 = önceki oyuncular + yenileri).
- "Başlayan / biten oyun" sayıları oyuncu bazlıdır (arkadaş odasında iki oyuncu da sayılır) ve ramp dahil tüm kademeyi kapsar.
- Tur zamanlayıcı sapması, hiç oynamayan oyuncunun 30 sn'lik turunun sunucu tarafından geçilmesi ile ölçüldü. Sapma olay döngüsü gecikmesiyle birlikte artıyor ama 3000 oyuncuda bile en kötü 74 ms.
- Sürekli CPU maliyeti kabaca **100 oyuncu başına çekirdeğin %0.7'si** (400, 800 ve 1500 oyuncuda aynı oran). 3000'de %0.88'e çıkıyor, çünkü o kademede oyunlar ardı ardına bitip yeni oyun (yeni tahta) başlattı.

### 5.2 Bellek sınırı (--max-old-space-size=400) ile 3000 oyuncu

Sunucu `--max-old-space-size=400` ile başlatıldı, 3000 oyuncu saniyede 25 hızla eklendi:
3000/3000 bağlı, 0 hata, 0 kopma, RSS ort 259 / tepe 268 MB, heap tepe 146 MB (sınıra çok uzak), hamle p95 22.8 ms, p99 83 ms.
CPU bu koşuda 10.3% çıktı çünkü oyunlar henüz bitmemişti (az yeni tahta). Bellek davranışı sağlıklı: kaba hesapla oyuncu başına 0.06 ile 0.09 MB,
yani 400 MB RSS ancak 4500 ile 5500 oyuncu civarında dolar. **Bellek darboğaz değil.**

### 5.3 Yeni oyunlar aniden gelirse (başarısız senaryo)

Aynı kademe daha hızlı eklendiğinde (saniyede 80 yeni oyuncu, 800 oyuncu 10 sn içinde; `results/fastramp-80perSec.json`):
sadece 627 ve ikinci denemede 328 bağlantı ayakta kaldı, 76 ile 216 bağlantı hatası, istemcide "xhr poll error" / "xhr post error".
Tamamı solo olan 800 oyuncu denemesinde sadece 102 bağlantı kaldı. Hepsi boşta olan 800 oyuncuda hiç sorun çıkmadı (800/800).
(Son üç kısa teşhis koşusunun ham çıktısı kaydedilmedi, sadece `fastramp-80perSec.json` ilk koşuyu içerir.)
Yani sorun bağlantı sayısı değil, **aynı anda çok sayıda oda/tahta oluşturmak**: o ramp'ta saniyede ~44 tahta x 40 ms = çekirdeğin %100'ünden fazlası.
(Not: bu ilk koşuda ramp CPU'su henüz ölçülmüyordu, neden çıkarımdır. Sonraki koşularda ramp CPU %35 ile %66 ölçülüp tahta üretimiyle uyumlu çıktı.)

### 5.4 Fonksiyon bazlı mikro ölçüm (`scripts/load/micro.js`, bu makinede)

| İş | Süre |
|---|---|
| `generateBoard` (tahta üretimi, tarih tohumlu da aynı) | **ort 39.8 ms, p95 57 ms, maks 96 ms** |
| `calculateOptimalChampions` (oyun sonu, zincir açık/kapalı) | 4.4 / 3.6 ms |
| `validateMove + applyMove` (tek hamle) | 0.09 ms |
| `JSON.stringify(initSession)` | 0.03 ms |

Mesaj boyutları: `initSession` 6.1 KB (4.3 KB tahta + 1.5 KB şampiyon listesi), `resumeSession` 6.7 KB, `gameStart` 0.2 KB,
`turnTimer` 0.15 KB, `moveSuccess` 0.15 KB, **`gameOver` 33.8 KB** (içinde "en iyi şampiyonlar" listesi, iki oyuncuya da gider).

### 5.5 CPU profili (1500 oyuncu, `node --cpu-prof`, `scripts/load/profile-top.js`)

Sunucunun meşgul olduğu sürenin dağılımı:

| Pay | Nerede |
|---|---|
| **%72** | `packages/game-core/src/board.js`: `evalStrategicLayout` %35.9, isimsiz iç fonksiyon (satır 92) %22.3, `generateBoard` %10.4 |
| ~%6 | Ağ yazma (`writev`, soket ve log çıktısı) |
| ~%5 | socket.io + engine.io + ws + parser (mesaj kodlama/çözme) |
| ~%2.4 | Çöp toplayıcı (GC) |
| <%1.2 | `apps/server` kodu (handler'lar, kurallar) |

`board.js:137` simulated annealing döngüsü en fazla 2500 adım yapıyor ve her adımda tüm yerleşimi baştan değerlendiriyor (`evalStrategicLayout`).
Oyuncu hamleleri, oda yönetimi ve payload'lar toplamda ihmal edilebilir.

### 5.6 Statik dosyalar (`scripts/load/static.js`, 300 sayfa yüklemesi)

| Senaryo | İndirilen | İstek | Sunucu CPU / 100 sayfa yüklemesi (bu makine) |
|---|---|---|---|
| Lobi (index, style.css, app.js, socket.io.js, manifest, 3 ikon) | **446 KB** | 8 | **0.53 sn** (sayfa başı ~5 ms) |
| Lobi + 1 oyun (37 tahta ikonu + 25 şampiyon resmi) | **1.72 MB** | 70 | **3.0 sn** (sayfa başı ~30 ms) |
| Socket.IO bağlantı kurulumu (anonim, 100 soket) | küçük | polling + upgrade | 0.063 sn (soket başı ~0.6 ms) |

Başka bulgular:

- `index.html`, `app.js` ve `style.css` **sıkıştırılmadan** gidiyor (Express'te sıkıştırma yok): 343 KB ham, gzip ile 80 KB, brotli ile 65 KB. (`socket.io.js` kendi gzip'ini yapıyor: 37.5 KB.)
- `Cache-Control: public, max-age=0`: tarayıcı her ziyarette her dosyayı yeniden sorar (ETag ile 304 dönebilir ama yine de istek ve CPU).
- Toplam varlıklar: 173 şampiyon PNG'si 4.8 MB, tahta ikonları (icons, regions, skins) 82 dosya 1.1 MB.
- Mukayese: bir lobi ziyareti yaklaşık bir **oyun başlatmanın %13'ü**, oyun açan bir ziyaret ise **bir tahta üretiminin kendisi kadar** (~30 ms) CPU yer.

### 5.7 Sıkıştırma + önbellek sonrası (§8 #4 uygulandı, 200 sayfa yüklemesi)

`compression` (gzip/br) ve `Cache-Control` başlıkları eklendi (`apps/server/src/http/cache.js`). HTML/JS/CSS/manifest `no-cache` + ETag (her ziyarette 304 ile doğrulanır), `/assets/**` 7 gün (`public, max-age=604800`), `/api/*` ve `/healthz` `no-store`. İlk ziyaret (boş tarayıcı önbelleği) ölçümü, aynı makine, `scripts/load/static.js --loads=200`:

| Senaryo | İndirilen önce | İndirilen sonra | Sunucu CPU / 100 yükleme önce | sonra |
|---|---|---|---|---|
| Lobi (8 istek) | 446 KB | **183 KB** (-59%) | 0.44 sn | 0.48 sn (gürültü sınırında; sıkıştırma her istekte yeniden yapılıyor) |
| Lobi + 1 oyun (70 istek) | 1.70 MB | **1.47 MB** (-14%) | 2.96 sn | 2.49 sn (gürültü payı büyük) |

- Metin dosyaları: `app.js` 217 KB -> 53 KB, `style.css` 83 KB -> 17 KB, `index.html` -> 11 KB (br). PNG/SVG varlıkları zaten sıkışık, sıkıştırılmaz ya da kazanç küçüktür.
- İlk ziyarette sunucu CPU'su düşmedi (sıkıştırma CPU yer), kazanç **bant genişliğinde** ve **tekrar ziyaretlerde**: tarayıcı `/assets/**` için hiç istek atmaz (7 gün), diğer dosyalar için koşullu istek 304 döner (gövde yok). Oyun açan tekrar ziyaretteki 62 varlık isteği sıfıra iner.
- Gerçek CDN (Cloudflare Pages) önünde statik dosyalar sunucuya hiç gelmez; bu ayar yerel geliştirme ve yedek sunum içindir.

## 6. Render Free için tahmin

Kriter: CPU ortalaması 0.1 CPU'nun %70'i altında, yani **bu makinede çekirdeğin ~%7'si**; RSS 400 MB altında.

- **Bellek:** 3000 oyuncuda bile 290 MB. Bellek 512 MB'yi aşmadan binlerce oyuncu taşır. Sınırlayıcı değil.
- **CPU (sürekli yük):** %7 eşiği 800 oyuncuda (%5.6) ile 1500 oyuncu (%10.7) arasında, doğrusal kabulle **~1000 oyuncu**.
- **Belirsizlik:** Render'ın çekirdeği bu dizüstü çekirdeğinin 0.7 ile 1.3 katı hızında olabilir. Bu aralıkla kapasite **~700 ile ~1300**.
  Gerçek oyuncu davranışı (daha kısa oyunlar, daha çok yeni oyun açılışı, tarayıcı yeniden bağlanmaları, DB yazmaları) kapasiteyi aşağı çeker; bu yüzden güvenli aralık olarak **500 ile 1500 eşzamanlı oyuncu** diyoruz, en olası ~1000.
- **Asıl risk yeni oyun hızı:** Bir tahta 40 ms CPU'dur. Kotası çekirdeğin %10'u olan bir ortamda bu tek iş ~400 ms'lik donma demektir ve sunucudaki herkes bunu hisseder.
  Sadece tahta üretimine ayrılırsa bile saniyede ~1.7 yeni oyunu aşamazsınız. Bir reklam ya da paylaşım sonrası 10 saniyede 50 kişi gelirse sunucu bu testte gördüğümüz gibi kilitlenir (bölüm 5.3).
- **Gecikme:** Bu makinede p95 hamle gecikmesi 3000 oyuncuda 64 ms. Render'da CPU kotası nedeniyle işler bir "bekle-çalış" ritmine girer; yük arttıkça
  yüzlerce ms bekleyebilir. Sınırın altında (yaklaşık 500 oyuncu) tipik gecikme 2 ms civarında kalır.
- **Statik dosyalar da aynı CPU'dan yer:** Sayfa ziyareti (lobi 5 ms, oyunlu 30 ms, Render'da bunun kat kat fazlası) kapasiteyi daha da düşürür. Ziyaretçi sayısı eşzamanlı oyuncu sayısından çok yüksekse (reklam trafiği) kapasite aşağı çekilir.

## 7. Darboğazlar (kanıtlarıyla)

1. **Tahta üretimi (`generateBoard`, board.js:137 civarı).** 40 ms, profilde meşgul sürenin %72'si, tek başına olay döngüsünü bloke ediyor. Her oda açılışında, her rematch'te çağrılıyor.
2. **Statik dosyaların Node'dan servis edilmesi.** Sıkıştırma yok, önbellek yok, lobi ziyareti 446 KB, oyunlu ziyaret 1.7 MB ve ~30 ms CPU.
3. **Oyun sonu yükü.** `calculateOptimalChampions` 4.4 ms + 33.8 KB `gameOver` yükü iki oyuncuya ayrı ayrı gidiyor. Tek başına küçük, ama oyun bitişleri toplu olunca birikir.
4. **Tek işlem, tek iş parçacığı.** Her şey tek olay döngüsünde: herhangi bir ağır iş herkesin gecikmesini artırıyor (lag p99 50 ile 68 ms bu makinede).
5. **Ağ yazması ve loglar.** Profilde ~%6 `writev`. Her bağlantı ve ayrılma info seviyesinde loglanıyor (1500 bağlantıda ~230 KB log).

## 8. Önerilen düzeltmeler (etkiye göre sıralı, UYGULANMADI)

1. **Tahta üretimini ucuzlat (en büyük etki, tahmini kapasite ~2.5 ile 3.5 katı).** Seçenekler: önceden üretilmiş yüzlerce tahtayı bir dosyada tutup rastgele seçmek
   (günlük mod hâlâ tarih tohumundan üretilir, günde bir kez, ve sonucu önbelleğe alınır), ya da `evalStrategicLayout`'u hızlandırmak / adım sayısını düşürmek.
   Not: tohumlu yolda RNG çağrı sırası değişirse günün tahtası değişir (CLAUDE.md uyarısı), bu yüzden günlük tahtaya dokunmayan yol seçilmeli.
2. **Statik dosyaları Cloudflare Pages'e taşı.** Sunucudan sayfa/JS/CSS/resim CPU'sunu ve ~%100 çıkış trafiğinin büyük kısmını kaldırır, otomatik sıkıştırma ve önbellek gelir. Zaten yol haritasında var; bu ölçüm gerekçesini verir.
3. **Yeni oyun açılışına giriş kontrolü (admission control).** Saniyede en fazla N oda oluştur, fazlası için `SERVER_BUSY` ya da kısa kuyruk. Böylece ani sıçrama sunucuyu kilitlemez, mevcut oyunlar akmaya devam eder.
4. **Sıkıştırma ve önbellek başlıkları** (statik dosyalar sunucuda kalacaksa): gzip/brotli, `Cache-Control` ile `max-age` + içerik hash'li dosya adı. Bayt azalır (343 KB -> ~80 KB), tekrar ziyaretler neredeyse bedava olur.
5. **Bağlantı/ayrılma loglarını `debug` seviyesine al** ya da örnekle. Küçük ama bedava kazanç.
6. **Oyun sonu yükünü küçült:** `gameOver` içindeki "en iyi şampiyonlar" listesini yalnızca istendiğinde göndermek (33.8 KB), istemcide hesaplatmak ya da sunucuda önbellek.
7. **(İzleme)** Render'a çıkınca bu `scripts/load` düzeneğini gerçek hedefe değil sadece yerel kopyaya karşı kullanın; gerçek hizmeti yüklemeyin. Gerçek kapasiteyi canlıda `process.cpuUsage` benzeri bir ölçümle (kendi güvenli log satırınızla) doğrulayın.

## 10. Oda üst sınırı: 2500 oda doluyken bellek (2026-12-03)

`maxRooms` varsayılanı 5000'den 2500'e indirildi (`MAX_ROOMS` ortam değişkeni). Ölçüm `scripts/load/fill-rooms.js` ile, aynı makinede, `STORAGE=memory`, `NODE_ENV=production`, port 3103,
IP soket sınırı yalnızca test için kapalı. Her soket bir solo oda açtı (saniyede 15 oda, ~3 dk), sonra 30 sn tutuldu. 2500 bağlantının hiçbiri kopmadı.

| Koşul | RSS tepe (dolum sırasında) | RSS ort / tepe (dolu, 30 sn) | Heap tepe | Lag p99 ort / maks (dolu) | CPU ort (dolu) |
|---|---|---|---|---|---|
| Normal | 342 MB | 211 / 301 MB | 200 MB | 13 / 59 ms | %5.2 |
| `--max-old-space-size=400` | 216 MB | 177 / 212 MB | 117 MB | 20 / 45 ms | %6.2 |

- 2501. oda: hem `joinRoom {mode:'solo'}` hem `createRoom` `errorMsg` kodu `SERVER_BUSY` aldı, sunucu çökmedi (`/healthz` 200).
- 100 oda kapatılınca 100 yeni oda kabul edildi, 101.si yine `SERVER_BUSY`: kapasite geri geliyor, sızıntı yok.
- Sonuç: RSS her iki koşulda da 450 MB'ın rahatça altında (en kötü 342 MB, 512 MB sınırında ~170 MB pay); 2500 güvenli. Uyarı: 400 MB heap sınırında dolum sırasında tek seferlik lag p99 tepesi 1 sn görüldü (çöp toplama baskısı); ölçüm 3 dk dolum, yani ani yük değil. Oda açılış hızı sınırı hâlâ CPU (bölüm 5.3).
- Not: odalar solo ve boşta; aktif oyunlu 2500 oda daha çok bellek ve CPU kullanır (bölüm 5.1: 3000 oyuncu, ~1650 oda, RSS tepe 290 MB). Gerçek kapasite sınırı CPU'dur, bu sınır yalnızca kötü niyetli doluluğa karşı tavandır.
- Yeniden üretmek: `node scripts/load/fill-rooms.js --cap=2500 --port=3103 --name=rooms2500 --rate=15 --hold=30` (`--server-args="--max-old-space-size=400"` ile ikinci koşu). Çıktılar `scripts/load/results/rooms2500*.json`.

## 9. Yeniden üretmek için

```
node scripts/load/run.js --steps=50,100,200,400,800,1500,3000 --hold=60 --workers=4 --port=3101 --name=main --rate=20
node scripts/load/run.js --steps=3000 --hold=60 --workers=4 --port=3101 --name=mem400 --rate=25 "--server-args=--max-old-space-size=400"
node scripts/load/run.js --steps=400,1500 --hold=60 --workers=4 --port=3101 --name=prof1500 --rate=20 --cpu-prof
node scripts/load/profile-top.js <dosya>.cpuprofile
node scripts/load/micro.js
node scripts/load/static.js --port=3102 --loads=300
```

`run.js` sunucuyu kendisi başlatır ve bitirince durdurur (3000 portu reddedilir). Geçici dosyalar (`probe.jsonl`, `server.log`, profil) sistem geçici klasöründe `rift-load/<ad>` altına yazılır.
Çıktılar `scripts/load/results/` altında: `main.json` (ana tablo), `mem400.json`, `prof1500.json`, `fastramp-80perSec.json`, `micro.json`, `static.json`.

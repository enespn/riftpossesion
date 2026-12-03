# Veri senkronizasyon raporu

Durum: **UYGULANDI.** `npm run data:sync` artik oyunun kullandigi `packages/pack-lol/champions.json` ve `skins.json` dosyalarini dogrudan uretir.
Otomatik alanlar kaynaktan, tur/cinsiyet/ikinci bolgeler `packages/pack-lol/curation/` kaynakli listelerinden, mekanikler DDragon yetenek metninden (`packages/pack-lol/MECHANICS.md` tanimlari) gelir; istisnalar `scripts/data/overrides.json` kayitlarindan.
"Onceki" degerler `scripts/data/baseline/` altindaki uygulama oncesi kopyadir. `packages/pack-lol/generated/` yalniz inceleme icin ara cikti.

## Kaynaklar

| Kaynak                | Surum                                               | Indirme zamani           | Lisans/Not                                                     |
| --------------------- | --------------------------------------------------- | ------------------------ | -------------------------------------------------------------- |
| ddragon               | 16.23.1                                             | 2026-12-02T19:35:21.880Z | Riot Games API / Data Dragon (official, free)                  |
| communitydragon       | 16.23.8418428+branch.releases-16-23.content.release | 2026-12-02T19:35:21.880Z | CommunityDragon (data extracted from the game client; Riot IP) |
| communitydragon_tr_tr | 16.23.8418428+branch.releases-16-23.content.release | 2026-12-02T19:35:21.880Z | CommunityDragon (data extracted from the game client; Riot IP) |
| communitydragon_ko_kr | 16.23.8418428+branch.releases-16-23.content.release | 2026-12-02T19:35:21.880Z | CommunityDragon (data extracted from the game client; Riot IP) |
| universe              | snapshot 2026-12-02                                 | 2026-12-02T19:35:21.880Z | Riot Universe public JSON (official, undocumented)             |
| wiki                  | snapshot 2026-12-02                                 | 2026-12-02T19:35:21.880Z | CC BY-SA 3.0 (attribution required if used in the game)        |

Alan -> kaynak: roller = DDragon `tags`; kaynak = DDragon `partype` (Mana->Mana, Energy->Energy, diger->Manaless); menzil = Wiki `rangetype` (+ kayitli istisnalar); cikis yili = Wiki `date`; bolge = Universe faction (`scripts/data/factionMap.json`); skin serileri = CDragon `skinLines` (`scripts/data/skinlineMap.json`).

## Uygulanan degisiklikler (ozet)

Sampiyon sayisi: 173 (DDragon ile ayni). Sira degismedi.

| Alan              | Degisen sampiyon                                                                                                                         | Kaynak                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Roller            | 34                                                                                                                                       | DDragon tags                                                        |
| Kaynak (resource) | 10 (ham degerler: Energy, Fury/Other, Grit/Other, Health/Other, Heat/Other, Mana, Manaless, Shield/Other -> yalniz Mana/Energy/Manaless) | DDragon partype                                                     |
| Menzil            | 3                                                                                                                                        | Wiki rangetype + 5 kayitli istisna                                  |
| Cikis yili        | 2                                                                                                                                        | Wiki date                                                           |
| Bolge             | 55                                                                                                                                       | Universe faction + kaynakli ikinci bolgeler (curation/regions.json) |
| Skin serileri     | 13 kriterde degisiklik: +30 / -26 sampiyon-uyelik                                                                                        | CDragon skinLines                                                   |
| Tur (species)     | 58                                                                                                                                       | LoL Wiki infobox (curation/species-gender.json) + 4 kayitli istisna |
| Cinsiyet          | 6                                                                                                                                        | LoL Wiki zamiri (curation/species-gender.json)                      |
| Mekanikler (MECH) | 54                                                                                                                                       | DDragon yetenek metni + MECHANICS.md                                |

Kaynak sinifi: `matchRules.json` icindeki `Manaless` -> `resource includes "/Other"` kurali artik gereksiz (ham "Fury/Other" gibi degerler kalmadi), kaldirildi; `resource === "Manaless"` kriter adiyla zaten eslesir.

## Kriter basina sampiyon sayisi (once / sonra)

Isaret: UYARI = en az %30 dusus ya da dusup 10un altina inmis (oyun dengesi icin kontrol edin). "dusuk (degismedi)" = zaten 10dan az uyeli.

| Kategori | Kriter             | Once | Sonra | Fark | Not               |
| -------- | ------------------ | ---- | ----- | ---- | ----------------- |
| REGION   | Ionia              | 31   | 26    | -5   |                   |
| REGION   | Noxus              | 29   | 23    | -6   |                   |
| REGION   | Piltover           | 16   | 11    | -5   | UYARI             |
| REGION   | Zaun               | 18   | 16    | -2   |                   |
| REGION   | Demacia            | 19   | 17    | -2   |                   |
| REGION   | Freljord           | 18   | 16    | -2   |                   |
| REGION   | Shurima            | 28   | 13    | -15  | UYARI             |
| REGION   | Shadow Isles       | 14   | 10    | -4   |                   |
| REGION   | Bilgewater         | 12   | 9     | -3   | UYARI             |
| REGION   | Bandle City        | 15   | 9     | -6   | UYARI             |
| REGION   | Targon             | 12   | 7     | -5   | UYARI             |
| REGION   | Void               | 9    | 9     | 0    | dusuk (degismedi) |
| REGION   | Ixtal              | 9    | 8     | -1   | UYARI             |
| SKIN     | Spirit Blossom     | 33   | 36    | +3   |                   |
| SKIN     | PROJECT            | 27   | 28    | +1   |                   |
| SKIN     | High Noon          | 35   | 35    | 0    |                   |
| SKIN     | Star Guardian      | 26   | 27    | +1   |                   |
| SKIN     | Blood Moon         | 23   | 23    | 0    |                   |
| SKIN     | Pool Party         | 26   | 26    | 0    |                   |
| SKIN     | Dark Star          | 34   | 19    | -15  | UYARI             |
| SKIN     | Coven              | 16   | 24    | +8   |                   |
| SKIN     | Battle Academia    | 16   | 17    | +1   |                   |
| SKIN     | HEARTSTEEL         | 6    | 6     | 0    | dusuk (degismedi) |
| SKIN     | K/DA               | 5    | 5     | 0    | dusuk (degismedi) |
| SKIN     | True Damage        | 33   | 31    | -2   |                   |
| SKIN     | Arcana             | 14   | 14    | 0    |                   |
| SKIN     | Anima Squad        | 16   | 13    | -3   |                   |
| SKIN     | Empyrean           | 14   | 14    | 0    |                   |
| SKIN     | Elderwood          | 15   | 17    | +2   |                   |
| SKIN     | Winterblessed      | 15   | 15    | 0    |                   |
| SKIN     | Arcade             | 16   | 17    | +1   |                   |
| SKIN     | Porcelain          | 11   | 11    | 0    |                   |
| SKIN     | Sentinel / Ruined  | 17   | 16    | -1   |                   |
| SKIN     | Battlecast         | 14   | 14    | 0    |                   |
| SKIN     | Dragonslayer       | 10   | 10    | 0    |                   |
| SKIN     | Fright Night       | 11   | 11    | 0    |                   |
| SKIN     | Astronaut          | 14   | 14    | 0    |                   |
| SKIN     | Debonair           | 11   | 11    | 0    |                   |
| SKIN     | Cafe Cuties        | 10   | 12    | +2   |                   |
| SKIN     | Inkshadow          | 7    | 11    | +4   |                   |
| SPECIES  | Human              | 111  | 89    | -22  |                   |
| SPECIES  | Monster/Beast      | 27   | 16    | -11  | UYARI             |
| SPECIES  | Aspect/Celestial   | 19   | 11    | -8   | UYARI             |
| SPECIES  | Undead/Spirit      | 35   | 21    | -14  | UYARI             |
| SPECIES  | Yordle             | 15   | 15    | 0    |                   |
| SPECIES  | Vastaya            | 10   | 8     | -2   | UYARI             |
| SPECIES  | Golem/Construct    | 12   | 7     | -5   | UYARI             |
| SPECIES  | Darkin             | 5    | 5     | 0    | dusuk (degismedi) |
| GENDER   | Male               | 93   | 99    | +6   |                   |
| GENDER   | Female             | 68   | 68    | 0    |                   |
| GENDER   | Indeterminate      | 12   | 6     | -6   | UYARI             |
| YEAR     | Released 2009-2013 | 117  | 117   | 0    |                   |
| YEAR     | Released 2014-2018 | 25   | 25    | 0    |                   |
| YEAR     | Released 2019-2023 | 24   | 24    | 0    |                   |
| YEAR     | Released 2024+     | 7    | 7     | 0    | dusuk (degismedi) |
| ROLE     | Fighter            | 74   | 60    | -14  |                   |
| ROLE     | Mage               | 78   | 75    | -3   |                   |
| ROLE     | Tank               | 52   | 46    | -6   |                   |
| ROLE     | Marksman           | 35   | 33    | -2   |                   |
| ROLE     | Assassin           | 50   | 46    | -4   |                   |
| ROLE     | Support            | 48   | 43    | -5   |                   |
| RESOURCE | Mana               | 145  | 145   | 0    |                   |
| RESOURCE | Manaless           | 22   | 22    | 0    |                   |
| RESOURCE | Energy             | 6    | 6     | 0    | dusuk (degismedi) |
| RANGE    | Melee              | 93   | 94    | +1   |                   |
| RANGE    | Ranged             | 85   | 84    | -1   |                   |
| MECH     | Knockup            | 82   | 74    | -8   |                   |
| MECH     | Stun               | 60   | 59    | -1   |                   |
| MECH     | Shield             | 60   | 59    | -1   |                   |
| MECH     | Dash               | 97   | 105   | +8   |                   |
| MECH     | Root               | 33   | 29    | -4   |                   |
| MECH     | True Damage        | 33   | 31    | -2   |                   |
| MECH     | Stealth            | 20   | 19    | -1   |                   |
| MECH     | Global Ult         | 19   | 12    | -7   | UYARI             |
| MECH     | Fear               | 10   | 10    | 0    |                   |
| MECH     | Silence            | 7    | 6     | -1   | UYARI             |
| MECH     | Charm              | 4    | 4     | 0    | dusuk (degismedi) |
| MECH     | Suppression        | 7    | 6     | -1   | UYARI             |
| MECH     | Taunt              | 3    | 3     | 0    | dusuk (degismedi) |
| MECH     | Blind              | 4    | 4     | 0    | dusuk (degismedi) |
| MECH     | Revive             | 6    | 6     | 0    | dusuk (degismedi) |

Uyari verilen kriterler (azalan): Piltover (16 -> 11), Shurima (28 -> 13), Bilgewater (12 -> 9), Bandle City (15 -> 9), Targon (12 -> 7), Ixtal (9 -> 8), Dark Star (34 -> 19), Monster/Beast (27 -> 16), Aspect/Celestial (19 -> 11), Undead/Spirit (35 -> 21), Vastaya (10 -> 8), Golem/Construct (12 -> 7), Indeterminate (12 -> 6), Global Ult (19 -> 12), Silence (7 -> 6), Suppression (7 -> 6)
Zaten dusuk olup degismeyen (<10 uye): Void (9), HEARTSTEEL (6), K/DA (5), Darkin (5), Released 2024+ (7), Energy (6), Charm (4), Taunt (3), Blind (4), Revive (6)

## Skin serileri

Chroma sayilmaz; prestige/varyant skinler serinin uyesidir. Alt seriler ana kriterin icinde. Kriter -> kapsanan CDragon serileri:

- **Spirit Blossom** (36) -> [171] Spirit Blossom + [218] Spirit Blossom Springs
- **PROJECT** (28) -> [18] PROJECT
- **High Noon** (35) -> [39] High Noon
- **Star Guardian** (27) -> [19] Star Guardian Season 1 + [20] Star Guardian Season 2 + [119] Star Guardian Season 3 + [161] Star Guardian Season 4
- **Blood Moon** (23) -> [12] Blood Moon
- **Pool Party** (26) -> [15] Pool Party
- **Dark Star** (19) -> [44] Dark Star
- **Coven** (24) -> [92] Coven
- **Battle Academia** (17) -> [113] Battle Academia
- **HEARTSTEEL** (6) -> [199] HEARTSTEEL
- **K/DA** (5) -> [91] K/DA
- **True Damage** (5) -> [120] True Damage
- **Arcana** (14) -> [146] Arcana
- **Anima Squad** (13) -> [156] Anima Squad
- **Empyrean** (14) -> [186] Empyrean
- **Elderwood** (17) -> [58] Elderwood
- **Winterblessed** (15) -> [187] Winterblessed
- **Arcade** (17) -> [10] Arcade: Heroes + [11] Arcade: Battle Bosses
- **Porcelain** (11) -> [154] Porcelain
- **Sentinel / Ruined** (16) -> [147] Sentinels of Light + [138] Ruined
- **Battlecast** (14) -> [25] Battlecast
- **Dragonslayer** (10) -> [13] Dragon World [istisna: yalniz adi "Dragonslayer " ile baslayan skinler]
- **Fright Night** (11) -> [170] Fright Night
- **Astronaut** (14) -> [94] Astronauts
- **Debonair** (11) -> [23] Debonair
- **Cafe Cuties** (12) -> [153] Cafe Cuties
- **Inkshadow** (11) -> [192] Inkshadow

Ayri tutulan benzer adli seriler:

- Winterblessed: [47] Winter Wonder - Different series (Zeri has Winter Wonder, not Winterblessed). Kept separate.
- Spirit Blossom: [163] Spirit Guard - Only Spirit Guard Udyr; separate series despite similar name. Not included.
- Sentinel / Ruined: [164] Ruination - Only King Viego; event series, not Ruined/Sentinel. Not included.
- PROJECT: [17] Program - Different series (Program skins). Not included.
- Dragonslayer: [13] Dragon World - Line name differs from criterion; mapped through skin names (Dragonslayer X). Please verify.

### Seri bazinda degisiklik

- **Spirit Blossom** 33 -> 36; eklenen: Sona (Spirit Blossom Springs Sona); Volibear (Spirit Blossom Springs Volibear); Yunara (Spirit Blossom Springs Yunara)
- **Star Guardian** 26 -> 27; eklenen: Morgana (Star Nemesis Morgana)
- **PROJECT** 27 -> 28; eklenen: Sivir (PROJECT: Sivir)
- **High Noon** 35 -> 35; eklenen: Locke (High Noon Locke); Miss Fortune (Cowgirl Miss Fortune); cikarilan: Aatrox, Renekton
- **Coven** 16 -> 24; eklenen: Anivia (Old God Anivia); Ivern (Old God Ivern); Malphite (Old God Malphite); Mordekaiser (Old God Mordekaiser); Nocturne (Old God Nocturne); Urgot (Old God Urgot); Volibear (The Thousand-Pierced Bear); Warwick (Old God Warwick)
- **Dark Star** 34 -> 19; eklenen: Kai'Sa (Dark Star Kai'Sa); Xerath (Dark Star Xerath); Yorick (Dark Star Yorick); cikarilan: Anivia, Ashe, Bel'Veth, Hecarim, Illaoi, Kassadin, Lulu, Master Yi, Nami, Nautilus, Nidalee, Nunu & Willump, Rakan, Sion, Skarner, Vladimir, Xayah, Xin Zhao
- **Battle Academia** 16 -> 17; eklenen: Kayn (Battle Academia Kayn)
- **Elderwood** 15 -> 17; eklenen: Ahri (Elderwood Ahri); Nocturne (Old God Nocturne)
- **Sentinel / Ruined** 17 -> 16; eklenen: Yasuo (Sea Dog Yasuo); cikarilan: Akshan, Viego
- **Anima Squad** 16 -> 13; cikarilan: Aatrox, Bel'Veth, Rek'Sai
- **Arcade** 16 -> 17; eklenen: Bel'Veth (Battle Boss Bel'Veth); Caitlyn (Arcade Caitlyn, Prestige Arcade Caitlyn, Prestige Arcade Caitlyn (2022)); cikarilan: Lucian
- **Cafe Cuties** 10 -> 12; eklenen: Neeko (Cafe Cuties Neeko); Zoe (Cafe Cuties Zoe)
- **Inkshadow** 7 -> 11; eklenen: Lee Sin (Inkshadow Lee Sin); Nilah (Inkshadow Nilah); Pyke (Inkshadow Pyke); Renekton (Inkshadow Renekton)

## Skin serisi adlari (resmi TR / KR)

Kaynak: CommunityDragon `skinlines.json` (tr_tr, ko_kr; Riot TR/KR sunucularinin istemci adlari). Eslesme `scripts/data/skinlineMap.json` seri kimlikleriyle; birden fazla alt seri varsa ortak bastaki kelimeler (Star Guardian Season 1..4 -> Star Guardian), iliskisiz seriler " / " ile birlestirilir. Dragonslayer icin CDragon serisi yok: `overrides.json` kaydi, skin adlarinin ortak onekiyle dogrulanir.

Mevcut `public/app.js` ceviriden farkli olan: 15 / 27. Kaynak sutunu: line = tek seri adi, lines-common-prefix = alt serilerin ortak oneki, lines-joined = seri adlari birlestirildi, override = kayitli istisna.

| Kriter            | en                | Mevcut tr                 | Resmi tr                         | Mevcut ko            | Resmi ko                    | Kaynak (tr/ko)                          |
| ----------------- | ----------------- | ------------------------- | -------------------------------- | -------------------- | --------------------------- | --------------------------------------- |
| Spirit Blossom    | Spirit Blossom    | Ruh Çiçeği                | Ruh Çiçeği                       | 영혼의 꽃            | 영혼의 꽃                   | lines-common-prefix/lines-common-prefix |
| PROJECT           | PROJECT           | PROJE                     | **KOD ADI**                      | 프로젝트             | 프로젝트                    | line/line                               |
| High Noon         | High Noon         | Vahşi Batılı              | Vahşi Batılı                     | 하이 눈              | 하이 눈                     | line/line                               |
| Star Guardian     | Star Guardian     | Yıldız Muhafızı           | **Yıldız Muhafızları**           | 별 수호자            | 별 수호자                   | lines-common-prefix/override            |
| Blood Moon        | Blood Moon        | Kanlı Ay                  | Kanlı Ay                         | 불의 축제            | **핏빛달**                  | line/line                               |
| Pool Party        | Pool Party        | Havuz Partisi             | Havuz Partisi                    | 수영장 파티          | 수영장 파티                 | line/line                               |
| Dark Star         | Dark Star         | Sonsuz Karanlık           | Sonsuz Karanlık                  | 암흑의 별            | 암흑의 별                   | line/line                               |
| Coven             | Coven             | Cadılar Meclisi           | Cadılar Meclisi                  | 악의 여단            | 악의 여단                   | line/line                               |
| Battle Academia   | Battle Academia   | Savaş Akademisi           | Savaş Akademisi                  | 전투사관학교         | 전투사관학교                | line/line                               |
| HEARTSTEEL        | HEARTSTEEL        | HEARTSTEEL                | HEARTSTEEL                       | HEARTSTEEL           | HEARTSTEEL                  | line/line                               |
| K/DA              | K/DA              | K/DA                      | K/DA                             | K/DA                 | K/DA                        | line/line                               |
| True Damage       | True Damage       | True Damage               | True Damage                      | True Damage          | True Damage                 | line/line                               |
| Arcana            | Arcana            | Arkana                    | **Mistik**                       | 아르카나             | 아르카나                    | line/line                               |
| Anima Squad       | Anima Squad       | Anima Müfrezesi           | **Anima Timi**                   | 동물특공대           | 동물특공대                  | line/line                               |
| Empyrean          | Empyrean          | Gök Kubbe                 | **Arş Hükümdarı**                | 창공                 | 창공                        | line/line                               |
| Elderwood         | Elderwood         | Ağaçata                   | **Ağaç Ata**                     | 나무정령             | 나무정령                    | line/line                               |
| Winterblessed     | Winterblessed     | Kışın Kutsanmışları       | **Kışın Seçilmişi**              | 겨울의 축복          | 겨울의 축복                 | line/line                               |
| Arcade            | Arcade            | Jeton Düşmanı             | **Arcade**                       | 아케이드             | 아케이드                    | lines-common-prefix/lines-common-prefix |
| Porcelain         | Porcelain         | Porselen                  | Porselen                         | 도자기               | 도자기                      | line/line                               |
| Sentinel / Ruined | Sentinel / Ruined | Işık Muhafızı / Mahvolmuş | **Işık Muhafızları / Mahvolmuş** | 빛의 감시자 / 몰락한 | **빛의 감시자 / 몰락한 자** | lines-joined/lines-joined               |
| Battlecast        | Battlecast        | Savaş Makinesi            | Savaş Makinesi                   | 전투 기계            | 전투 기계                   | line/line                               |
| Dragonslayer      | Dragonslayer      | Ejderkatili               | Ejderkatili                      | 용 사냥꾼            | 용 사냥꾼                   | override/override                       |
| Fright Night      | Fright Night      | Korku Gecesi              | **Dehşet Gecesi**                | 공포의 밤            | 공포의 밤                   | line/line                               |
| Astronaut         | Astronaut         | Astronot                  | **Astronotlar**                  | 우주비행사           | 우주비행사                  | line/line                               |
| Debonair          | Debonair          | Centilmen                 | **Kazanova**                     | 연미복               | 연미복                      | line/line                               |
| Cafe Cuties       | Cafe Cuties       | Pastane Güzelleri         | **Tatlı Pastane**                | 달콤한 카페          | **귀염둥이 카페**           | line/line                               |
| Inkshadow         | Inkshadow         | Mürekkepgölge             | **Gölgedövmeli**                 | 먹그림자             | 먹그림자                    | line/line                               |

## Sorulan ornekler

### Zeri / Winterblessed

Zeri'nin skin kriterleri (son hal): Fright Night
Zeri skinleri (CDragon):

- Withered Rose Zeri -> 141 Withered Rose
- Ocean Song Zeri -> 159 Ocean Song
- Immortal Journey Zeri -> 81 Immortal Journey
- Fright Night Zeri -> 170 Fright Night
- Prestige Fright Night Zeri -> 170 Fright Night
- Winter Wonder Zeri -> 47 Winter Wonder

Winter Wonder (line 47) kriter listemizde yok; Winterblessed (line 187) uyeleri arasinda Zeri YOK.

Winterblessed son liste (15): Annie, Camille, Diana, Hecarim, Hwei, Lucian, Mel, Senna, Shaco, Swain, Sylas, Thresh, Warwick, Zilean, Zoe

Spirit Blossom icinde Sona: evet, Volibear: evet, Yunara: evet. Battle Academia icinde Kayn: evet.

Dragonslayer son liste (10): Braum, Diana, Jarvan IV, Kayle, Olaf, Pantheon, Trundle, Twitch, Vayne, Xin Zhao

## Roller

Degisen: 34. Kaynak DDragon `tags` birebir.

| Sampiyon       | Onceki                   | Simdi            |
| -------------- | ------------------------ | ---------------- |
| Kayle          | Fighter/Mage/Marksman    | Marksman/Mage    |
| Anivia         | Mage/Support             | Mage             |
| Camille        | Fighter/Tank/Assassin    | Fighter/Assassin |
| Diana          | Fighter/Assassin/Mage    | Fighter/Assassin |
| Ekko           | Assassin/Fighter/Mage    | Assassin/Mage    |
| Galio          | Tank/Mage/Support        | Tank/Mage        |
| Gragas         | Fighter/Mage/Tank        | Fighter/Mage     |
| Graves         | Marksman/Fighter         | Marksman         |
| Jax            | Fighter/Assassin         | Fighter          |
| Kai'Sa         | Marksman/Assassin/Mage   | Marksman/Mage    |
| Kayn           | Assassin/Fighter/Tank    | Fighter/Assassin |
| Kennen         | Mage/Marksman            | Mage             |
| Kled           | Fighter/Tank             | Fighter          |
| Locke          | Marksman/Assassin/Mage   | Assassin/Mage    |
| Malphite       | Tank/Fighter/Mage        | Tank/Mage        |
| Malzahar       | Mage/Assassin            | Mage             |
| Maokai         | Tank/Mage/Support        | Tank/Support     |
| Nautilus       | Tank/Support/Fighter     | Tank/Support     |
| Nunu & Willump | Tank/Fighter/Mage        | Tank/Mage        |
| Ornn           | Tank/Fighter             | Tank             |
| Pantheon       | Fighter/Assassin/Support | Fighter/Assassin |
| Qiyana         | Assassin/Fighter         | Assassin         |
| Rammus         | Tank/Fighter             | Tank             |
| Rek'Sai        | Fighter/Assassin/Tank    | Fighter/Tank     |
| Ryze           | Mage/Fighter             | Mage             |
| Sejuani        | Tank/Fighter             | Tank             |
| Shen           | Tank/Support             | Tank             |
| Shyvana        | Fighter/Tank/Mage        | Fighter/Tank     |
| Singed         | Tank/Fighter/Mage        | Tank/Mage        |
| Swain          | Mage/Fighter/Support     | Mage/Support     |
| Sylas          | Mage/Assassin/Fighter    | Mage/Assassin    |
| Vladimir       | Mage/Tank/Fighter        | Mage/Fighter     |
| Zaahen         | Fighter/Tank             | Fighter          |
| Zac            | Tank/Support/Fighter     | Tank/Fighter     |

## Kaynak (resource)

Mana -> Mana, Energy -> Energy, diger her sey -> Manaless. Degisen sampiyon: 10 (Dr. Mundo, Mordekaiser, Rek'Sai, Renekton, Rengar, Rumble, Sett, Shyvana, Tryndamere, Zac).

## Menzil

Resmi sinif = Wiki `rangetype` (Melee/Ranged). DDragon `attackrange >= 300` esigiyle capraz kontrol; celisenler (veri Wiki sinifini kullanir):

| Sampiyon | attackrange | Esik sonucu | Wiki (uygulanan) |
| -------- | ----------- | ----------- | ---------------- |
| Jayce    | 125         | Melee       | Ranged           |
| Lillia   | 325         | Ranged      | Melee            |
| Rakan    | 300         | Ranged      | Melee            |

Kayitli istisna (iki form): Jayce, Nidalee, Elise, Gnar, Kayle

Degisen: 3 (Samira: Melee -> Ranged; Locke: Ranged -> Melee; Rakan: Ranged -> Melee).

## Bolge (Riot Universe faction)

`regions` = Universe `associated-faction-slug` (esleme: `scripts/data/factionMap.json`). Ikinci bolge = `curation/regions.json` (Universe biyografisinden alinti + kaynak URL). Bagimsiz (`unaffiliated`) ve ikinci bolgesi de olmayan sampiyonlar hicbir bolgeye uymaz (`["Runeterra"]`).

Bolgesiz (15): Alistar, Aurelion Sol, Bard, Evelynn, Fiddlesticks, Jax, Kindred, Nami, Nocturne, Ryze, Senna, Shaco, Tahm Kench, Zaahen, Zilean

Degisen: 55 sampiyon (kaynaksiz eski ikinci bolgeler kalkti, kaynakli olanlar eklendi).

| Sampiyon     | Onceki                        | Simdi            |
| ------------ | ----------------------------- | ---------------- |
| Gnar         | Freljord/Bandle City          | Freljord         |
| Kayle        | Demacia/Targon                | Demacia          |
| Samira       | Shurima/Noxus                 | Noxus            |
| Aatrox       | Shurima/Runeterra             | Shurima          |
| Alistar      | Runeterra/Noxus               | Runeterra        |
| Annie        | Noxus/Runeterra               | Noxus            |
| Aurelion Sol | Targon/Runeterra              | Runeterra        |
| Bard         | Targon/Runeterra              | Runeterra        |
| Brand        | Freljord/Runeterra            | Freljord         |
| Cassiopeia   | Noxus/Shurima                 | Noxus            |
| Corki        | Bandle City/Piltover          | Bandle City      |
| Fiddlesticks | Demacia/Runeterra             | Runeterra        |
| Fizz         | Bilgewater/Bandle City        | Bilgewater       |
| Heimerdinger | Bandle City/Piltover          | Piltover         |
| Ivern        | Ionia/Freljord                | Ionia            |
| Jax          | Shurima/Runeterra             | Runeterra        |
| Jinx         | Zaun/Piltover                 | Zaun             |
| Kai'Sa       | Void/Shurima                  | Void             |
| Kassadin     | Shurima/Void                  | Void             |
| Kayn         | Noxus/Ionia/Runeterra/Shurima | Ionia            |
| Kennen       | Bandle City/Ionia             | Ionia            |
| Kha'Zix      | Void/Ixtal                    | Void             |
| Kled         | Bandle City/Noxus             | Noxus            |
| Locke        | Piltover/Zaun                 | Demacia          |
| Lucian       | Demacia/Shadow Isles          | Demacia          |
| Lulu         | Bandle City/Ionia             | Bandle City      |
| Malphite     | Ixtal/Shurima                 | Ixtal            |
| Malzahar     | Shurima/Void                  | Void             |
| Mordekaiser  | Noxus/Shadow Isles            | Noxus            |
| Morgana      | Demacia/Targon                | Demacia          |
| Nami         | Bilgewater/Targon             | Runeterra        |
| Nocturne     | Demacia/Runeterra             | Runeterra        |
| Olaf         | Freljord/Bilgewater           | Freljord         |
| Orianna      | Piltover/Zaun                 | Piltover         |
| Poppy        | Bandle City/Demacia           | Demacia          |
| Rek'Sai      | Void/Shurima                  | Void             |
| Renata Glasc | Zaun/Piltover                 | Zaun             |
| Rengar       | Ixtal/Shurima                 | Ixtal            |
| Rumble       | Bandle City/Shurima           | Bandle City      |
| Ryze         | Runeterra/Noxus               | Runeterra        |
| Senna        | Demacia/Shadow Isles          | Runeterra        |
| Sett         | Ionia/Noxus                   | Ionia            |
| Singed       | Zaun/Piltover/Noxus           | Zaun/Piltover    |
| Skarner      | Ixtal/Shurima                 | Ixtal            |
| Sona         | Ionia/Demacia                 | Demacia          |
| Soraka       | Targon/Ionia                  | Targon           |
| Sylas        | Demacia/Freljord              | Demacia          |
| Tahm Kench   | Bilgewater/Runeterra          | Runeterra        |
| Taliyah      | Shurima/Ionia                 | Shurima          |
| Veigar       | Bandle City/Noxus             | Bandle City      |
| Vladimir     | Noxus/Shadow Isles            | Noxus            |
| Zaahen       | Ionia/Shurima/Runeterra       | Runeterra        |
| Ziggs        | Bandle City/Zaun/Piltover     | Zaun/Bandle City |
| Zilean       | Shurima/Runeterra             | Runeterra        |
| Zyra         | Ixtal/Shurima                 | Ixtal            |

Universe'te olup DDragon'da olmayan (oyuna eklenmedi): Norra (release-date 2026-02-12T19:00:00.000Z)

## Cikis yili (Wiki date)

Degisen: 2. Universe tarihleri kullanilmaz.

| Sampiyon | Onceki | Simdi |
| -------- | ------ | ----- |
| Locke    | 2025   | 2026  |
| Zaahen   | 2024   | 2025  |

## Kayitli istisnalar (`scripts/data/overrides.json`)

- Dragonslayer / skinNamePrefix = "Dragonslayer " - CommunityDragon has no 'Dragonslayer' skin line; the skins live in the 'Dragon World' line (id 13). User decision: the criterion keeps its name and only the champions with a skin named 'Dragonslayer <champion>' in that line qualify. (https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/skins.json)
- Dragonslayer / localizedName.tr = "Ejderkatili" - No tr_TR skinline is named Dragonslayer (line 13 is 'Ejderha Dünyası' = Dragon World). Official tr_TR skin names of the Dragonslayer skins all start with 'Ejderkatili ' (e.g. Ejderkatili Olaf, Ejderkatili Vayne). data:sync verifies this value against the fetched skin names. (https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/tr_tr/v1/skins.json)
- Dragonslayer / localizedName.ko = "용 사냥꾼" - No ko_KR skinline is named Dragonslayer (line 13 is '용의 세계' = Dragon World). Official ko_KR skin names of the Dragonslayer skins all start with '용 사냥꾼 ' (e.g. 용 사냥꾼 올라프, 용 사냥꾼 베인). data:sync verifies this value against the fetched skin names. (https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/ko_kr/v1/skins.json)
- Star Guardian / localizedName.ko = "별 수호자" - The four official ko_KR line names are '별 수호자 시즌 1' to '별 수호자 시즌 4' (en: Star Guardian Season 1-4). Their common leading words include the season word '시즌', which is not part of the series name; the series name is '별 수호자'. data:sync verifies it is a prefix of all four line names. (https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/ko_kr/v1/skinlines.json)
- Jayce / ranges = ["Melee","Ranged"] - Form-changing champion: Mercury Hammer (melee) and Mercury Cannon (ranged). User decision: both Melee and Ranged. (https://wiki.leagueoflegends.com/en-us/Jayce)
- Nidalee / ranges = ["Melee","Ranged"] - Form-changing champion: Human form (ranged) and Cougar form (melee). User decision: both Melee and Ranged. (https://wiki.leagueoflegends.com/en-us/Nidalee)
- Elise / ranges = ["Melee","Ranged"] - Form-changing champion: Human form (ranged) and Spider form (melee). User decision: both Melee and Ranged. (https://wiki.leagueoflegends.com/en-us/Elise)
- Gnar / ranges = ["Melee","Ranged"] - Form-changing champion: Mini Gnar (ranged) and Mega Gnar (melee). User decision: both Melee and Ranged. (https://wiki.leagueoflegends.com/en-us/Gnar)
- Kayle / ranges = ["Melee","Ranged"] - Form-changing champion: melee at first and ranged once Ascension is reached (Divine Ascent). User decision: both Melee and Ranged. (https://wiki.leagueoflegends.com/en-us/Kayle)
- Jax / species = [] - Species is 'Unknown' in Riot lore (wiki infobox: Unknown, possibly Sand-Troll). User decision 2026-12-02: matches no species criterion. (https://wiki.leagueoflegends.com/en-us/Universe:Jax)
- Rammus / species = [] - Species is 'Unknown' in Riot lore (wiki infobox: Unknown, possibly Baccai). User decision 2026-12-02: matches no species criterion. (https://wiki.leagueoflegends.com/en-us/Universe:Rammus)
- Shaco / species = [] - Species is 'Unknown' in Riot lore (wiki infobox: Unknown). User decision 2026-12-02: matches no species criterion. (https://wiki.leagueoflegends.com/en-us/Universe:Shaco)
- Zyra / species = [] - Species is 'Unknown' in Riot lore (wiki infobox: Unknown, possibly a new species). User decision 2026-12-02: matches no species criterion. (https://wiki.leagueoflegends.com/en-us/Universe:Zyra)

## Acik konular

1. Kriter sayisi cok dusen kriterler yukaridaki tabloda UYARI ile isaretli (oyun dengesi icin kontrol edin).
2. Tur kaydi bos 4 sampiyon (Jax, Rammus, Shaco, Zyra) lore'da bilinmiyor: hicbir tur kriterine uymaz (kullanici karari).
3. Dusuk guvenli kayitlar `packages/pack-lol/curation/*-diff.md` icinde listelenir.

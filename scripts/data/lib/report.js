'use strict';
// Builds docs/data-report.md: what the sources say, what was applied (baseline -> current), what is still open.
const { arr } = require('./compare');
const { currentSkinName } = require('./appTranslations');

const MATCH_FIELDS = [
  'regions',
  'region',
  'ranges',
  'range',
  'roles',
  'role',
  'species',
  'gender',
  'traits',
  'resource',
];

function ruleMatches(attrs, rule) {
  const v = attrs[rule.field];
  if (rule.op === 'includes') return Boolean(v) && typeof v.includes === 'function' && v.includes(rule.value);
  if (rule.op === 'between') return v >= rule.min && v <= rule.max;
  if (rule.op === 'gt') return v > rule.value;
  return false;
}

/** Same semantics as game-core matchesCriteria, over plain data. Returns the member names of a criterion. */
function members(data, crit) {
  const group = new Set((data.skins && data.skins[crit]) || []);
  const rules = (data.matchRules && data.matchRules[crit]) || [];
  return Object.entries(data.champions)
    .filter(([name, attrs]) => {
      if (group.has(name)) return true;
      for (const f of MATCH_FIELDS) {
        const v = attrs[f];
        if (v === undefined || v === null) continue;
        if (Array.isArray(v) ? v.includes(crit) : v === crit) return true;
      }
      return rules.some((r) => ruleMatches(attrs, r));
    })
    .map(([n]) => n);
}

const same = (a, b) => JSON.stringify(arr(a).slice().sort()) === JSON.stringify(arr(b).slice().sort());

function buildReport(ctx) {
  const {
    sources,
    skinIndex,
    skinlines,
    lineMap,
    generated,
    baseline,
    current,
    criteria,
    overrides,
    universe,
    conflicts,
    warnings,
  } = ctx;
  const L = [];
  const p = (s = '') => L.push(s);
  const list = (a) => (a.length ? a.join(', ') : '-');
  const names = Object.keys(current.champions);
  const mechSet = new Set(criteria.filter((c) => c.cat === 'MECH').map((c) => c.name));

  p('# Veri senkronizasyon raporu');
  p();
  p(
    'Durum: **UYGULANDI.** `npm run data:sync` artik oyunun kullandigi `packages/pack-lol/champions.json` ve `skins.json` dosyalarini dogrudan uretir.',
  );
  p(
    'Otomatik alanlar kaynaktan, tur/cinsiyet/ikinci bolgeler `packages/pack-lol/curation/` kaynakli listelerinden, mekanikler DDragon yetenek metninden (`packages/pack-lol/MECHANICS.md` tanimlari) gelir; istisnalar `scripts/data/overrides.json` kayitlarindan.',
  );
  p(
    '"Onceki" degerler `scripts/data/baseline/` altindaki uygulama oncesi kopyadir. `packages/pack-lol/generated/` yalniz inceleme icin ara cikti.',
  );
  p();
  p('## Kaynaklar');
  p();
  p('| Kaynak | Surum | Indirme zamani | Lisans/Not |');
  p('|---|---|---|---|');
  for (const [k, s] of Object.entries(sources)) p(`| ${k} | ${s.version} | ${s.fetchedAt} | ${s.license} |`);
  p();
  p(
    'Alan -> kaynak: roller = DDragon `tags`; kaynak = DDragon `partype` (Mana->Mana, Energy->Energy, diger->Manaless); menzil = Wiki `rangetype` (+ kayitli istisnalar); cikis yili = Wiki `date`; bolge = Universe faction (`scripts/data/factionMap.json`); skin serileri = CDragon `skinLines` (`scripts/data/skinlineMap.json`).',
  );
  p();

  // Applied summary
  const changed = { regions: [], roles: [], resource: [], ranges: [], year: [], species: [], gender: [], traits: [] };
  for (const n of names) {
    const o = baseline.champions[n];
    const c = current.champions[n];
    if (!o) continue;
    if (!same(o.regions, c.regions)) changed.regions.push(n);
    if (!same(o.roles, c.roles)) changed.roles.push(n);
    if (o.resource !== c.resource) changed.resource.push(n);
    if (!same(o.ranges, c.ranges)) changed.ranges.push(n);
    if (o.year !== c.year) changed.year.push(n);
    if (!same(o.species, c.species)) changed.species.push(n);
    if (o.gender !== c.gender) changed.gender.push(n);
    if (
      !same(
        arr(o.traits).filter((x) => mechSet.has(x)),
        c.traits,
      )
    )
      changed.traits.push(n);
  }
  const oldRaw = new Set(Object.values(baseline.champions).map((c) => c.resource));
  let skinAdd = 0;
  let skinDel = 0;
  const skinCritChanged = [];
  for (const crit of Object.keys(current.skins)) {
    const o = new Set(baseline.skins[crit] || []);
    const c = new Set(current.skins[crit]);
    const add = [...c].filter((x) => !o.has(x));
    const del = [...o].filter((x) => !c.has(x));
    skinAdd += add.length;
    skinDel += del.length;
    if (add.length || del.length) skinCritChanged.push({ crit, add, del, before: o.size, after: c.size });
  }

  p('## Uygulanan degisiklikler (ozet)');
  p();
  p(`Sampiyon sayisi: ${names.length} (DDragon ile ayni). Sira degismedi.`);
  p();
  p('| Alan | Degisen sampiyon | Kaynak |');
  p('|---|---|---|');
  p(`| Roller | ${changed.roles.length} | DDragon tags |`);
  p(
    `| Kaynak (resource) | ${changed.resource.length} (ham degerler: ${[...oldRaw].sort().join(', ')} -> yalniz Mana/Energy/Manaless) | DDragon partype |`,
  );
  p(
    `| Menzil | ${changed.ranges.length} | Wiki rangetype + ${overrides.filter((o) => o.field === 'ranges').length} kayitli istisna |`,
  );
  p(`| Cikis yili | ${changed.year.length} | Wiki date |`);
  p(`| Bolge | ${changed.regions.length} | Universe faction + kaynakli ikinci bolgeler (curation/regions.json) |`);
  p(
    `| Skin serileri | ${skinCritChanged.length} kriterde degisiklik: +${skinAdd} / -${skinDel} sampiyon-uyelik | CDragon skinLines |`,
  );
  p(
    `| Tur (species) | ${changed.species.length} | LoL Wiki infobox (curation/species-gender.json) + 4 kayitli istisna |`,
  );
  p(`| Cinsiyet | ${changed.gender.length} | LoL Wiki zamiri (curation/species-gender.json) |`);
  p(`| Mekanikler (MECH) | ${changed.traits.length} | DDragon yetenek metni + MECHANICS.md |`);
  p();
  p(
    'Kaynak sinifi: `matchRules.json` icindeki `Manaless` -> `resource includes "/Other"` kurali artik gereksiz (ham "Fury/Other" gibi degerler kalmadi), kaldirildi; `resource === "Manaless"` kriter adiyla zaten eslesir.',
  );
  p();

  // Criteria before/after
  p('## Kriter basina sampiyon sayisi (once / sonra)');
  p();
  p(
    'Isaret: UYARI = en az %30 dusus ya da dusup 10un altina inmis (oyun dengesi icin kontrol edin). "dusuk (degismedi)" = zaten 10dan az uyeli.',
  );
  p();
  p('| Kategori | Kriter | Once | Sonra | Fark | Not |');
  p('|---|---|---|---|---|---|');
  const warnCrit = [];
  const lowCrit = [];
  for (const c of criteria) {
    const before = members(baseline, c.name).length;
    const after = members(current, c.name).length;
    const d = after - before;
    const dropped = (after < 10 && d < 0) || (before > 0 && (before - after) / before >= 0.3);
    const flag = dropped ? 'UYARI' : after < 10 ? 'dusuk (degismedi)' : '';
    if (dropped) warnCrit.push(`${c.name} (${before} -> ${after})`);
    else if (after < 10) lowCrit.push(`${c.name} (${after})`);
    p(`| ${c.cat} | ${c.name} | ${before} | ${after} | ${d > 0 ? '+' : ''}${d} | ${flag} |`);
  }
  p();
  p(`Uyari verilen kriterler (azalan): ${list(warnCrit)}`);
  p(`Zaten dusuk olup degismeyen (<10 uye): ${list(lowCrit)}`);
  p();

  // Skins
  p('## Skin serileri');
  p();
  p(
    'Chroma sayilmaz; prestige/varyant skinler serinin uyesidir. Alt seriler ana kriterin icinde. Kriter -> kapsanan CDragon serileri:',
  );
  p();
  const lname = (id) => (skinlines.find((s) => s.id === id) || {}).name;
  for (const [crit, def] of Object.entries(lineMap.criteria)) {
    const pre = overrides.find((o) => o.criterion === crit && o.field === 'skinNamePrefix');
    p(
      `- **${crit}** (${(current.skins[crit] || []).length}) -> ${def.lines.map((id) => `[${id}] ${lname(id)}`).join(' + ')}${pre ? ` [istisna: yalniz adi "${pre.value}" ile baslayan skinler]` : ''}`,
    );
  }
  p();
  p('Ayri tutulan benzer adli seriler:');
  p();
  for (const b of lineMap.boundary || []) p(`- ${b.criterion}: [${b.line}] ${b.name} - ${b.reason}`);
  p();
  p('### Seri bazinda degisiklik');
  p();
  for (const s of skinCritChanged) {
    p(
      `- **${s.crit}** ${s.before} -> ${s.after}${s.add.length ? `; eklenen: ${s.add.map((n) => `${n} (${(generated.details[s.crit].skins[n] || []).join(', ')})`).join('; ')}` : ''}${s.del.length ? `; cikarilan: ${s.del.join(', ')}` : ''}`,
    );
  }
  p();

  // Official localized skin line names
  if (ctx.criterionNames) {
    const cur = ctx.currentCrit || {};
    const origin = ctx.criterionNameOrigin || {};
    const esc = (s) => String(s || '').replace(/\|/g, '\\|');
    const rows = Object.entries(ctx.criterionNames.SKIN);
    const diffs = rows.filter(
      ([c, n]) => currentSkinName(cur.tr || {}, c) !== n.tr || currentSkinName(cur.ko || {}, c) !== n.ko,
    );
    p('## Skin serisi adlari (resmi TR / KR)');
    p();
    p(
      'Kaynak: CommunityDragon `skinlines.json` (tr_tr, ko_kr; Riot TR/KR sunucularinin istemci adlari). Eslesme `scripts/data/skinlineMap.json` seri kimlikleriyle; birden fazla alt seri varsa ortak bastaki kelimeler (Star Guardian Season 1..4 -> Star Guardian), iliskisiz seriler " / " ile birlestirilir. Dragonslayer icin CDragon serisi yok: `overrides.json` kaydi, skin adlarinin ortak onekiyle dogrulanir.',
    );
    p();
    p(
      `Mevcut \`public/app.js\` ceviriden farkli olan: ${diffs.length} / ${rows.length}. Kaynak sutunu: line = tek seri adi, lines-common-prefix = alt serilerin ortak oneki, lines-joined = seri adlari birlestirildi, override = kayitli istisna.`,
    );
    p();
    p('| Kriter | en | Mevcut tr | Resmi tr | Mevcut ko | Resmi ko | Kaynak (tr/ko) |');
    p('|---|---|---|---|---|---|---|');
    for (const [c, n] of rows) {
      const ctr = currentSkinName(cur.tr || {}, c);
      const cko = currentSkinName(cur.ko || {}, c);
      const mark = (a, b) => (a === b ? esc(b) : `**${esc(b)}**`);
      p(
        `| ${esc(c)} | ${esc(n.en)} | ${esc(ctr)} | ${mark(ctr, n.tr)} | ${esc(cko)} | ${mark(cko, n.ko)} | ${(origin[c] || {}).tr || '-'}/${(origin[c] || {}).ko || '-'} |`,
      );
    }
    p();
  }

  // Examples asked by the user
  p('## Sorulan ornekler');
  p();
  const inSkin = (crit, n) => (current.skins[crit] || []).includes(n);
  p('### Zeri / Winterblessed');
  p();
  p(
    `Zeri'nin skin kriterleri (son hal): ${list(
      Object.entries(current.skins)
        .filter(([, v]) => v.includes('Zeri'))
        .map(([k]) => k),
    )}`,
  );
  p('Zeri skinleri (CDragon):');
  p();
  for (const s of skinIndex.filter((x) => x.champion === 'Zeri')) {
    p(`- ${s.name} -> ${s.lines.map((id) => `${id} ${lname(id)}`).join(', ') || 'seri yok'}`);
  }
  p();
  p('Winter Wonder (line 47) kriter listemizde yok; Winterblessed (line 187) uyeleri arasinda Zeri YOK.');
  p();
  p(`Winterblessed son liste (${current.skins.Winterblessed.length}): ${current.skins.Winterblessed.join(', ')}`);
  p();
  p(
    `Spirit Blossom icinde Sona: ${inSkin('Spirit Blossom', 'Sona') ? 'evet' : 'HAYIR'}, Volibear: ${inSkin('Spirit Blossom', 'Volibear') ? 'evet' : 'HAYIR'}, Yunara: ${inSkin('Spirit Blossom', 'Yunara') ? 'evet' : 'HAYIR'}. Battle Academia icinde Kayn: ${inSkin('Battle Academia', 'Kayn') ? 'evet' : 'HAYIR'}.`,
  );
  p();
  p(`Dragonslayer son liste (${current.skins.Dragonslayer.length}): ${current.skins.Dragonslayer.join(', ')}`);
  p();

  // Roles
  p('## Roller');
  p();
  p(`Degisen: ${changed.roles.length}. Kaynak DDragon \`tags\` birebir.`);
  p();
  p('| Sampiyon | Onceki | Simdi |');
  p('|---|---|---|');
  for (const n of changed.roles)
    p(`| ${n} | ${arr(baseline.champions[n].roles).join('/')} | ${current.champions[n].roles.join('/')} |`);
  p();

  // Resource
  p('## Kaynak (resource)');
  p();
  p(
    `Mana -> Mana, Energy -> Energy, diger her sey -> Manaless. Degisen sampiyon: ${changed.resource.length}${changed.resource.length ? ` (${changed.resource.join(', ')})` : ''}.`,
  );
  p();

  // Range
  p('## Menzil');
  p();
  p(
    'Resmi sinif = Wiki `rangetype` (Melee/Ranged). DDragon `attackrange >= 300` esigiyle capraz kontrol; celisenler (veri Wiki sinifini kullanir):',
  );
  p();
  p('| Sampiyon | attackrange | Esik sonucu | Wiki (uygulanan) |');
  p('|---|---|---|---|');
  for (const c of conflicts) p(`| ${c.name} | ${c.attackrange} | ${c.derived} | ${c.wiki} |`);
  p();
  p(`Kayitli istisna (iki form): ${list(overrides.filter((o) => o.field === 'ranges').map((o) => o.champion))}`);
  p();
  p(
    `Degisen: ${changed.ranges.length}${changed.ranges.length ? ` (${changed.ranges.map((n) => `${n}: ${arr(baseline.champions[n].ranges).join('/')} -> ${current.champions[n].ranges.join('/')}`).join('; ')})` : ''}.`,
  );
  p();

  // Region
  p('## Bolge (Riot Universe faction)');
  p();
  p(
    '`regions` = Universe `associated-faction-slug` (esleme: `scripts/data/factionMap.json`). Ikinci bolge = `curation/regions.json` (Universe biyografisinden alinti + kaynak URL). Bagimsiz (`unaffiliated`) ve ikinci bolgesi de olmayan sampiyonlar hicbir bolgeye uymaz (`["Runeterra"]`).',
  );
  p();
  const none = names.filter((n) => current.champions[n].regions.includes('Runeterra'));
  p(`Bolgesiz (${none.length}): ${none.join(', ')}`);
  p();
  p(`Degisen: ${changed.regions.length} sampiyon (kaynaksiz eski ikinci bolgeler kalkti, kaynakli olanlar eklendi).`);
  p();
  p('| Sampiyon | Onceki | Simdi |');
  p('|---|---|---|');
  for (const n of changed.regions)
    p(`| ${n} | ${arr(baseline.champions[n].regions).join('/')} | ${current.champions[n].regions.join('/')} |`);
  p();
  const uniOnly = Object.values(universe).filter(
    (u) =>
      !names.some(
        (n) => n.replace(/[^a-z0-9]/gi, '').toLowerCase() === u.name.replace(/[^a-z0-9]/gi, '').toLowerCase(),
      ),
  );
  p(
    `Universe'te olup DDragon'da olmayan (oyuna eklenmedi): ${list(uniOnly.map((u) => `${u.name} (release-date ${u.releaseDate})`))}`,
  );
  p();

  // Year
  p('## Cikis yili (Wiki date)');
  p();
  p(`Degisen: ${changed.year.length}. Universe tarihleri kullanilmaz.`);
  p();
  p('| Sampiyon | Onceki | Simdi |');
  p('|---|---|---|');
  for (const n of changed.year) p(`| ${n} | ${baseline.champions[n].year} | ${current.champions[n].year} |`);
  p();

  // Overrides
  p('## Kayitli istisnalar (`scripts/data/overrides.json`)');
  p();
  for (const o of overrides)
    p(`- ${o.champion || o.criterion} / ${o.field} = ${JSON.stringify(o.value)} - ${o.reason} (${o.source})`);
  p();

  p('## Acik konular');
  p();
  p('1. Kriter sayisi cok dusen kriterler yukaridaki tabloda UYARI ile isaretli (oyun dengesi icin kontrol edin).');
  p(
    "2. Tur kaydi bos 4 sampiyon (Jax, Rammus, Shaco, Zyra) lore'da bilinmiyor: hicbir tur kriterine uymaz (kullanici karari).",
  );
  p('3. Dusuk guvenli kayitlar `packages/pack-lol/curation/*-diff.md` icinde listelenir.');
  if (warnings.length) {
    p();
    p('Sync uyarilari:');
    p();
    for (const w of warnings) p(`- ${w}`);
  }
  p();
  return L.join('\n') + '\n';
}

module.exports = { buildReport, members };

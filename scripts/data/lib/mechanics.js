'use strict';
// Derives the MECH criteria (Knockup, Stun, Dash, ...) from the official Data Dragon spell text.
// The written definitions live in packages/pack-lol/MECHANICS.md; this file is their executable form.
// Rule-of-thumb: a champion has a mechanic only if the official ability text names the effect.
// Per-ability exclusions / additions are registered below with a reason (they replace guesswork, not text).

const slots = ['Q', 'W', 'E', 'R', 'P'];

const stripText = (s) =>
  (s || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{.*?\}\}/g, 'X')
    .replace(/%i:\w+%/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// Knockup = ANY forced displacement of an enemy (user decision 2026-12-02): knock up/airborne, knock back/aside,
// pull, push, throw. Self-movement ("pulls himself", recoil) is Dash, not Knockup.
const KNOCK_UP = /knock(s|ed|ing)?\s+(\w+\s){0,2}up\b|airborne|knocks? [^.]{0,40}into the air/;
const DISPLACE =
  /knock(s|ed|ing)?\s+(\w+\s){0,3}(back|aside|away|backward|backwards|in the direction|toward|towards|into)\b|knocked back|\bpull(s|ed|ing)?\s+(in|enemies|them|him|her|the|nearby|all|an?|units?|targets?|it|enemy|champions|those|away|toward|towards)\b|\bpulling\b(?!\s+(himself|herself|itself))|\bpush(es|ed|ing)?\s+(enemies|them|the|nearby|him|her|back|away|units|all|target)\b|\bthrown\b|\b(flings|throws|tosses|hurls)\s+(an?|the)\s+(enemy|target|champion)\b|\b(flings|throws|tosses)\s+(nearby\s+)?enem|\bdisplac|knocking them|knocks enemies|knocks? (them|him|her|it)\b|knockback|knock-back|\bknocks?\b(?!\s+(up|\w+ up))/;
const KNOCKUP_RX = new RegExp(`${KNOCK_UP.source}|${DISPLACE.source}`, 'i');

// Dash = the champion relocates itself quickly by its own ability: dash, leap, lunge, charge, hop, recoil, and
// short-range blink/teleport. Map-wide teleports are NOT Dash (Twisted Fate R, Shen R, Ryze R, Tahm Kench W).
const DASH_RX =
  /\bdash(es|ing)?\b|\bleap(s|ing|ed)?\b|\blunge(s|d)?\b|\bvault(s|ing)?\b|\bhurtl\w+|\bcharges? (forward|toward|to |in a)|\bhops?\b|\bjump(s|ing)?\b|\bflips?\b|\bpounces?\b|\bpull(s|ing)? (himself|herself)|\blaunch(es)? (himself|herself)|\bsurges? forward|\brolls? (a short|forward)/i;
const BLINK_RX = /\bblinks?\b|\bteleport(s|ed)?\b|\bwarps\b/i;
// Short-range blink abilities (champion:slot) confirmed by reading the text; evidence is the blink sentence.
const BLINK_ALLOW = new Set([
  'Ezreal:E',
  'Fiddlesticks:R',
  "Kai'Sa:R",
  'Kassadin:R',
  'Katarina:E',
  'Lissandra:E',
  'Master Yi:Q',
  'Shaco:Q',
  'Zoe:R',
]);

const CFG = {
  Knockup: {
    rx: KNOCKUP_RX,
    excl: [
      'Samira:P', // only keeps an already airborne target
      'Yasuo:R', // requires an airborne target
      'Graves:P', // knocks back non-champions only
      'Amumu:Q', // pulls himself
      'Caitlyn:E', // recoil on herself
      'Illaoi:E', // pulls a spirit, not the body
      'Shaco:E', // "thrown Shiv" is a projectile
      'Skarner:Q', // thrown boulder is a projectile
      'Kled:E', // pulls minions only (Kled Q pulls champions)
    ],
  },
  Stun: {
    rx: /\bstun(s|ned|ning)?\b/i,
    excl: ['Alistar:P', 'Annie:R', 'Aurora:R', 'Gragas:E', 'Taliyah:Q', 'Sejuani:P'],
  },
  Shield: {
    rx: /shield/i,
    excl: [
      'Braum:Q',
      'Braum:E',
      'Leona:W',
      'Pantheon:E',
      'Leona:Q',
      'Rell:Q',
      'Renekton:W',
      'Lucian:P',
      'Blitzcrank:R',
      'Yuumi:W',
      'Yuumi:R',
      'Nilah:P',
      'Nilah:R',
    ],
  },
  Dash: {
    rx: DASH_RX,
    excl: [
      'Ivern:Q',
      'Ivern:R',
      "Kai'Sa:R",
      'Lulu:E',
      'Poppy:W',
      'Taliyah:E',
      'Tahm Kench:W',
      'Thresh:W',
      'Vex:P',
      'Yorick:E',
      'Azir:R',
      'Nidalee:P',
    ],
    adds: { 'Tryndamere:E': 1, 'Caitlyn:E': 1, 'Corki:W': 1, 'Alistar:W': 1, 'Nautilus:Q': 1, 'Ziggs:W': 1 },
  },
  Root: {
    rx: /\broot(s|ed|ing)?\b|immobiliz|snare|ensnar/i,
    excl: [
      'Dr. Mundo:P',
      "Bel'Veth:E",
      'Zyra:W',
      'Xerath:R',
      'Fiora:W',
      'Hwei:Q',
      "Kai'Sa:P",
      'Kayn:E',
      'Lucian:P',
      'Milio:R',
      'Morgana:E',
      'Neeko:P',
      'Olaf:R',
      'Ornn:W',
      'Samira:P',
      'Udyr:E',
      'Volibear:Q',
      'Yuumi:W',
      'Taliyah:R',
      'Zyra:P',
    ],
  },
  'True Damage': { rx: /true damage/i, excl: ['Locke:W'] },
  Stealth: {
    rx: /invisib|stealth|camouflag/i,
    excl: [
      'Diana:Q',
      'Elise:E',
      'Jhin:E',
      "Kog'Maw:R",
      'Nidalee:W',
      "Rek'Sai:W",
      'Shaco:W',
      'Teemo:R',
      'Xin Zhao:W',
      'Fiddlesticks:Q',
      'Neeko:R',
      'Pyke:P',
    ],
  },
  'Global Ult': { rx: null, adds: {} },
  Fear: {
    rx: /\bfear(s|ed|ing)?\b|\bflee\b|terrif/i,
    excl: ['Aatrox:R', "Kha'Zix:Q", "Kha'Zix:R", 'Hwei:W', 'Sivir:E'],
  },
  Silence: { rx: /silenc/i, excl: [] },
  Charm: { rx: /charm/i, excl: [] },
  Suppression: { rx: /suppress/i, excl: [] },
  Taunt: { rx: /\btaunt/i, excl: ['Briar:W', 'Naafiri:Q', 'Thresh:Q'] },
  // Blind = the Blind status OR reducing the target's vision/sight radius (user decision 2026-12-02).
  // Rek'Sai W reduces her OWN vision, so it does not match "reduces/reducing (their|the) vision|sight".
  Blind: {
    rx: /\bblind(s|ed|ing)?\b|\breduc(es|ing)\s+(their\s+|the\s+)?(vision|sight)\b/i,
    excl: ['Master Yi:Q', 'Quinn:R'],
  },
  Revive: { rx: /reviv|resurrect|reborn|reanimat/i, excl: [] },
};

// Pairs where the text supports the mechanic only weakly (judgement call); flagged for the user.
const LOW = new Set([
  'Akshan:Dash',
  'Xayah:Dash',
  'Tryndamere:Dash',
  'Caitlyn:Dash',
  'Corki:Dash',
  'Alistar:Dash',
  'Nautilus:Dash',
  'Ziggs:Dash',
  'Locke:Dash',
  'Nilah:Shield',
  'Nocturne:Global Ult',
  'Twisted Fate:Global Ult',
  'Ashe:Global Ult',
  'Draven:Global Ult',
  'Ezreal:Global Ult',
  'Zaahen:Revive',
  'Akshan:Revive',
  'Aphelios:Root',
  'Rammus:Knockup',
  'Fiora:Stun',
  'Seraphine:Stun',
  'Taliyah:Stun',
  'Yasuo:Shield',
  'Poppy:Shield',
  'Thresh:Dash',
  'Amumu:Dash',
  'Neeko:Dash',
  'Nunu & Willump:Knockup',
  'Hwei:Fear',
  'Vex:Fear',
  'Zilean:Revive',
  // blink/teleport-style Dash (user decision 2026-12-02): borderline where the teleport is channelled or returns
  'Fiddlesticks:Dash',
  'Zoe:Dash',
  "Kai'Sa:Dash",
]);

// Ultimates that reach the whole map by their wording.
const GLOBAL = {
  Gangplank: /anywhere on the map/i,
  Jinx: /across the map/i,
  Senna: /global beam/i,
  Shen: /anywhere on the map/i,
  Karthus: /all enemy champions/i,
  Soraka: /all allied champions/i,
  Mel: /regardless of their distance/i,
  'Twisted Fate': /all enemy champions/i,
  Nocturne: /all enemy champions/i,
};
// Only the Data Dragon range shows these are global (low confidence).
const GLOBAL_RANGE = { Ashe: 25000, Draven: 20000, Ezreal: 25000 };

// Reasons printed in curation/mechanics-diff.md for removed pairs.
const REMOVE_REASON = {
  Knockup: 'official text names no knock up / knock back / pull / push / throw of an enemy',
  Stun: 'official tooltip names no Stun for this champion (only knock up / slow / other CC)',
  Shield: 'no damage-absorbing Shield in the official text',
  Dash: 'official text has no self-movement verb (dash/leap/lunge/charge/hop/short blink)',
  Root: 'official text has no Root/Immobilize on enemies',
  'True Damage': 'official text has no true damage dealt by this champion',
  Stealth: 'official text has no invisibility/camouflage for the champion',
  'Global Ult': 'ultimate has long but finite range (not map-wide) per official text',
  Fear: 'official text has no Fear/Flee on enemy champions',
  Silence: 'official text has no Silence',
  Charm: 'official text has no Charm',
  Suppression: 'official text has no Suppress (devour/other effect)',
  Taunt: 'official text has no Taunt on enemies',
  Blind: 'official text has neither the Blind status nor a reduction of the target sight radius',
};
const REMOVE_NOTE = {
  'Renata Glasc:Revive': 'Bailout: "If the ally would die, they instead return to full Health" is death prevention.',
  'Tahm Kench:Suppression': 'R Devour swallows the target; text does not say Suppress.',
  'Briar:Global Ult': 'R range 12000 but text says only "flies to the location of the first champion it hits".',
  'Pantheon:Global Ult': 'R range 5500, finite.',
  'Xerath:Global Ult': 'R range 5000, finite.',
  'Ziggs:Global Ult': 'R range 5000, finite.',
  'Caitlyn:Global Ult': 'R range 3500, finite.',
  'Galio:Global Ult': 'R range 5500, finite (not map-wide).',
  'Ryze:Global Ult': 'R portal has finite range.',
  'Aphelios:Global Ult': 'R has finite range.',
  'Aurelion Sol:Dash': 'W Astral Flight is sustained flight, not a quick relocation.',
  'Taliyah:Dash': "R Weaver's Wall is a sustained ride, not a quick relocation.",
  'Bard:Dash': 'E Magical Journey opens a portal for several units; not a self-dash.',
  'Graves:Knockup': 'P knocks back non-champions only.',
};

function evid(txt, rx) {
  txt = txt.replace(/\.X\b/g, '.').replace(/\bX\b/g, '...');
  if (!rx.test(txt)) return null;
  const sents = txt.split(/(?<=[.!?])\s+/);
  const s = sents.find((x) => rx.test(x)) || txt;
  let w = s.split(/\s+/);
  if (w.length > 25) {
    const idx = s.slice(0, s.search(rx)).split(/\s+/).length - 1;
    const st = Math.max(0, Math.min(idx - 8, w.length - 25));
    w = w.slice(st, st + 25);
  }
  return w.join(' ').replace(/\s*\|\|\s*/g, ' ');
}

/**
 * ddData: Data Dragon championFull `data` object (id -> champion). mechNames: MECH criterion names (criteria.json order).
 * championOrder: output order. Returns { [champion]: { [mechanic]: { ability, source, evidence, confidence, alsoIn? } } }.
 */
function deriveMechanics(ddData, { mechNames, championOrder, version }) {
  const url = (id) => `https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion/${id}.json`;
  const byName = {};
  for (const c of Object.values(ddData)) byName[c.name] = c;
  const out = {};
  for (const name of championOrder) {
    const c = byName[name];
    if (!c) throw new Error(`mechanics: "${name}" is not in Data Dragon`);
    const ab = { P: { n: c.passive.name, t: stripText(c.passive.description), dsc: '' } };
    c.spells.forEach((s, i) => {
      ab['QWER'[i]] = { n: s.name, t: stripText(s.tooltip), dsc: stripText(s.description) };
    });
    const rec = {};
    for (const m of mechNames) {
      const cf = CFG[m];
      if (!cf) throw new Error(`mechanics: no rule for criterion "${m}"`);
      const hits = [];
      if (m === 'Global Ult') {
        if (GLOBAL[name]) {
          const a = ab.R;
          const ev = evid(`${a.t} || ${a.dsc}`, GLOBAL[name]);
          if (ev) hits.push(['R', ev]);
        } else if (GLOBAL_RANGE[name]) {
          hits.push(['R', `Data Dragon R range = ${GLOBAL_RANGE[name]} (global missile); no map-wide wording in text`]);
        }
      } else {
        for (const sl of slots) {
          const a = ab[sl];
          const txt = (a.t ? `${a.t} || ` : '') + a.dsc;
          const key = `${name}:${sl}`;
          if (cf.rx && cf.rx.test(txt) && !(cf.excl || []).includes(key)) {
            hits.push([sl, evid(a.t, cf.rx) || evid(a.dsc, cf.rx)]);
          } else if (m === 'Dash' && BLINK_ALLOW.has(key) && BLINK_RX.test(txt)) {
            hits.push([sl, evid(a.t, BLINK_RX) || evid(a.dsc, BLINK_RX)]);
          } else if (cf.adds && cf.adds[key]) {
            hits.push([sl, evid(`${a.t} ${a.dsc}`, /./)]);
          }
        }
      }
      if (hits.length) {
        const [sl, ev] = hits[0];
        rec[m] = {
          ability: `${sl} \u2014 ${ab[sl].n}`,
          source: url(c.id),
          evidence: ev,
          confidence: LOW.has(`${name}:${m}`) ? 'low' : 'high',
        };
        if (hits.length > 1) rec[m].alsoIn = hits.slice(1).map((h) => `${h[0]} \u2014 ${ab[h[0]].n}`);
      }
    }
    out[name] = rec;
  }
  return out;
}

module.exports = { deriveMechanics, stripText, CFG, LOW, REMOVE_REASON, REMOVE_NOTE, BLINK_ALLOW };

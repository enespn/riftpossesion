'use strict';
// i18n consistency check (npm run i18n:check). Fails (exit 1) when:
//   1. a TRANSLATIONS key (or crit entry) of `en` is missing / empty in `tr` or `ko`, or a language has extra keys,
//   2. {placeholders} differ between languages for the same key,
//   3. public/index.html has visible text, placeholder/title/aria-label/alt without an i18n hook (allowlist below),
//   4. a data-i18n* hook or a literal tx()/tf()/setText() key used in app.js is unknown.
// Hooks: data-i18n (text), data-i18n-js (text is written by app.js), data-i18n-placeholder / -title / -aria-label.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');

// Proper names / universal tokens that may stay untranslated in the static HTML.
const TEXT_ALLOWLIST = new Set([
  'English (EN)', 'Türkçe (TR)', '한국어 (KO)', // language names in their own language
  'VS',
]);
const ATTR_ALLOWLIST = new Set([
  'Discord', 'X (Twitter)', 'Instagram', 'TikTok', 'YouTube', 'X', // brand names
  'Rift Possession', // proper name
]);

const errors = [];
const fail = (msg) => errors.push(msg);

// ---- 1/2: TRANSLATIONS -------------------------------------------------------------------------------------------
const start = APP.indexOf('const TRANSLATIONS = ');
const end = APP.indexOf('\n};', start) + 3;
if (start < 0) throw new Error('TRANSLATIONS not found in public/app.js');
const T = vm.runInNewContext('(' + APP.slice(start + 'const TRANSLATIONS = '.length, end - 1) + ')');
const LANGS = ['tr', 'ko'];
const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');

function compare(enDict, dict, lang, scope) {
  for (const key of Object.keys(enDict)) {
    if (key === 'crit') continue;
    if (!(key in dict)) { fail(`[${lang}] missing ${scope}${key}`); continue; }
    if (typeof dict[key] !== 'string' || dict[key].trim() === '') fail(`[${lang}] empty ${scope}${key}`);
    else if (placeholders(enDict[key]) !== placeholders(dict[key])) {
      fail(`[${lang}] placeholder mismatch in ${scope}${key}: en=${placeholders(enDict[key])} ${lang}=${placeholders(dict[key])}`);
    }
  }
  for (const key of Object.keys(dict)) {
    if (key !== 'crit' && !(key in enDict)) fail(`[${lang}] extra key not in en: ${scope}${key}`);
  }
}
for (const lang of LANGS) {
  if (!T[lang]) { fail(`language ${lang} missing`); continue; }
  compare(T.en, T[lang], lang, '');
  compare(T.en.crit, T[lang].crit || {}, lang, 'crit.');
}

// ---- 4: keys referenced from app.js ------------------------------------------------------------------------------
const known = (k) => k in T.en;
const APP_CODE = APP.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
for (const re of [/\btx\(\s*'(\w+)'\s*\)/g, /\btf\(\s*'(\w+)'/g, /\bsetText\(\s*[\w.]+\s*,\s*'(\w+)'/g, /\bt:\s*'(\w+)'/g]) {
  let m;
  while ((m = re.exec(APP_CODE))) if (!known(m[1])) fail(`app.js uses unknown key '${m[1]}'`);
}

// ---- 3: index.html -----------------------------------------------------------------------------------------------
let html = HTML.replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/i, '');
html = html.replace(/<(script|style|svg|head)\b[\s\S]*?<\/\1>/gi, '');
const VOID = new Set(['meta', 'link', 'input', 'br', 'img', 'hr', 'source']);
const HOOK_ATTRS = ['data-i18n', 'data-i18n-js'];
const stack = [];
const tagRe = /<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
let tm;
const hasLetters = (s) => /[A-Za-z\u00C0-\u024F\uAC00-\uD7AF]/.test(s);
while ((tm = tagRe.exec(html))) {
  if (tm[4] !== undefined) {
    const text = tm[4].replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text || !hasLetters(text)) continue;
    if (stack.some((e) => e.covered)) continue;
    if (TEXT_ALLOWLIST.has(text)) continue;
    fail(`index.html: visible text without data-i18n: "${text.slice(0, 70)}"`);
    continue;
  }
  const [, closing, tag, attrs] = tm;
  const name = tag.toLowerCase();
  if (closing) { stack.pop(); continue; }
  const attr = (n) => { const r = new RegExp(`(?:^|\\s)${n}(?:="([^"]*)")?(?=\\s|/|$)`).exec(attrs); return r ? (r[1] === undefined ? '' : r[1]) : null; };
  const covered = HOOK_ATTRS.some((h) => attr(h) !== null);
  const dataKey = attr('data-i18n');
  if (dataKey && !known(dataKey)) fail(`index.html: unknown data-i18n key '${dataKey}'`);
  for (const [hook, real] of [['data-i18n-placeholder', 'placeholder'], ['data-i18n-title', 'title'], ['data-i18n-aria-label', 'aria-label']]) {
    const k = attr(hook);
    if (k && !known(k)) fail(`index.html: unknown ${hook} key '${k}'`);
    const val = attr(real);
    if (val && hasLetters(val) && k === null && !ATTR_ALLOWLIST.has(val)) {
      fail(`index.html: ${real}="${val}" on <${name}> has no ${hook}`);
    }
  }
  const alt = attr('alt');
  if (alt && hasLetters(alt) && !ATTR_ALLOWLIST.has(alt)) fail(`index.html: alt="${alt}" on <${name}> is not translatable`);
  if (!/\/\s*$/.test(attrs) && !VOID.has(name)) stack.push({ name, covered });
}

// ---- report ------------------------------------------------------------------------------------------------------
if (errors.length) {
  console.error(`i18n check FAILED (${errors.length}):`);
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
const count = Object.keys(T.en).length;
console.log(`i18n check OK: ${count} keys x ${LANGS.length + 1} languages, crit ${Object.keys(T.en.crit).length}, index.html hooks complete.`);

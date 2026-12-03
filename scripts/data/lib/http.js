'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

const USER_AGENT = 'rift-possession-data-sync';
const DELAY_MS = 400;
let lastRequestAt = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, { tries = 3 } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= tries; attempt++) {
    const wait = lastRequestAt + DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < tries) await sleep(1000 * attempt);
    }
  }
  throw lastErr;
}

/** Download `url` once into cacheDir/fileName (cache hit = no request). Returns the text. */
async function cachedText(url, cacheDir, fileName, { refresh = false } = {}) {
  const file = path.join(cacheDir, fileName);
  if (!refresh) {
    try {
      return { text: await fs.readFile(file, 'utf8'), fromCache: true };
    } catch {
      /* not cached */
    }
  }
  const text = await fetchText(url);
  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(file, text);
  return { text, fromCache: false };
}

module.exports = { fetchText, cachedText, USER_AGENT };

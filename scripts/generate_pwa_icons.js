'use strict';
// One-off asset script (not part of the runtime). Renders the game's own crest (public/assets/icons/rp-crest.svg)
// into PWA / social-share PNGs using a locally installed Chromium-based browser in headless mode.
// No npm dependency. Usage: node scripts/generate_pwa_icons.js
// Optional: BROWSER_PATH=<chrome|msedge executable>.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const iconsDir = path.join(root, 'public', 'assets', 'icons');
const crestSvg = fs.readFileSync(path.join(iconsDir, 'rp-crest.svg'), 'utf8');
const crestUri = 'data:image/svg+xml;base64,' + Buffer.from(crestSvg).toString('base64');

const candidates = [
  process.env.BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) throw new Error('No Chromium-based browser found. Set BROWSER_PATH.');

const BG = 'radial-gradient(ellipse at 50% 35%, #12264a 0%, #091428 55%, #03060d 100%)';

function page(w, h, body) {
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#03060d}
.bg{position:absolute;inset:0;background:${BG}}
.hex{position:absolute;opacity:.10}
img{position:absolute}
</style><div class="bg"></div>${body}`;
}

// Crest centered; `scale` = crest width as a fraction of the canvas (maskable needs it inside the 80% safe zone).
const iconBody = (size, scale) => {
  const s = Math.round(size * scale);
  return `<img src="${crestUri}" style="width:${s}px;height:${s}px;left:${(size - s) / 2}px;top:${(size - s) / 2}px">`;
};

const ogBody = `
<img src="${crestUri}" style="width:360px;height:360px;left:110px;top:135px">
<div style="position:absolute;left:520px;top:200px;right:60px;font-family:Georgia,'Times New Roman',serif;color:#f0e6d2">
  <div style="font-size:76px;font-weight:700;letter-spacing:6px;color:#fde047;text-shadow:0 0 24px rgba(250,204,21,.35)">RIFT POSSESSION</div>
  <div style="margin-top:22px;font-family:Arial,sans-serif;font-size:36px;color:#cbd5e1;letter-spacing:1px">Hex territory trivia strategy</div>
  <div style="margin-top:14px;font-family:Arial,sans-serif;font-size:28px;color:#38bdf8">Blue vs Red &middot; 37 hexes &middot; free to play</div>
</div>`;

const jobs = [
  ['icon-192.png', 192, 192, iconBody(192, 0.82)],
  ['icon-512.png', 512, 512, iconBody(512, 0.82)],
  ['icon-maskable-512.png', 512, 512, iconBody(512, 0.58)],
  ['apple-touch-icon.png', 180, 180, iconBody(180, 0.82)],
  ['og-image.png', 1200, 630, ogBody],
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-icons-'));
for (const [file, w, h, body] of jobs) {
  const html = path.join(tmp, file + '.html');
  fs.writeFileSync(html, page(w, h, body));
  const out = path.join(iconsDir, file);
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${path.join(tmp, 'profile')}`,
    `--window-size=${w},${h}`,
    `--screenshot=${out}`,
    'file:///' + html.replace(/\\/g, '/'),
  ], { stdio: 'ignore', timeout: 60000 });
  console.log('wrote', path.relative(root, out));
}
fs.rmSync(tmp, { recursive: true, force: true });


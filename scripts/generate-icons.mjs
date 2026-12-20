// יוצר את אייקוני האפליקציה (PNG) מתוך ה-SVG של הלוגו, עם הכיתוב "המטבח של אמא".
// הרצה: npm run icons   (דורש Playwright + Chromium מותקנים)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// require (ולא import) כדי לכבד NODE_PATH כשה-Playwright מותקן גלובלית
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const font = readFileSync(join(root, 'node_modules/@fontsource/frank-ruhl-libre/files/frank-ruhl-libre-hebrew-900-normal.woff2')).toString('base64');

const LOGO = `
  <path d="M36 28q5-6 0-12M64 28q-5-6 0-12M50 22q5-6 0-12" fill="none" stroke="#c9a24a" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M50 54C37 46 36 33 44.5 32.5c2.8-.2 4.6 1.6 5.5 3.6.9-2 2.7-3.8 5.5-3.6C64 33 63 46 50 54Z" fill="#d4573e"/>
  <rect x="20" y="54" width="60" height="7" rx="3.5" fill="#6b7a3a"/>
  <rect x="11" y="65" width="14" height="7" rx="3.5" fill="#9e4a2f"/>
  <rect x="75" y="65" width="14" height="7" rx="3.5" fill="#9e4a2f"/>
  <path d="M22 63h56v13a14 14 0 0 1-14 14H36a14 14 0 0 1-14-14Z" fill="#c0603f"/>
  <path d="M30 70h40" stroke="#f3d9b8" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`;

// הפרח (כמו src/components/Bloom.tsx) – הסמל של האפליקציה, על שם פרח
const petal = (d, fill, rot) => `<g transform="rotate(${rot})"><path d="${d}" fill="${fill}"/></g>`;
const BLOOM_DEFS = `<defs>
  <radialGradient id="bb" cx="0" cy="0" r="1" gradientUnits="objectBoundingBox"><stop offset="0%" stop-color="#f6b49a"/><stop offset="100%" stop-color="#d4573e"/></radialGradient>
  <linearGradient id="bf" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#f08a6b"/><stop offset="100%" stop-color="#fbd3c1"/></linearGradient>
  <radialGradient id="bc" cx="0.35" cy="0.35" r="0.75"><stop offset="0%" stop-color="#ffe9a8"/><stop offset="60%" stop-color="#e8c46a"/><stop offset="100%" stop-color="#c9a24a"/></radialGradient>
</defs>`;
const CORE = `<circle r="22" fill="url(#bc)"/>${Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2;
  return `<circle cx="${(Math.cos(a) * 12).toFixed(1)}" cy="${(Math.sin(a) * 12).toFixed(1)}" r="2.2" fill="#a8782a" opacity=".55"/>`;
}).join('')}<circle cx="-6" cy="-7" r="6" fill="#fff" opacity=".35"/>`;
const BLOOM = (open = true) =>
  `${BLOOM_DEFS}${open ? Array.from({ length: 8 }, (_, i) => petal('M0 0C-22-20-26-62 0-86C26-62 22-20 0 0Z', 'url(#bb)', 45 * i + 22.5)).join('') + Array.from({ length: 8 }, (_, i) => petal('M0 0C-17-15-20-47 0-66C20-47 17-15 0 0Z', 'url(#bf)', 45 * i) + `<g transform="rotate(${45 * i})"><path d="M0-8C-3-22-3-40 0-52" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" fill="none"/></g>`).join('') : ''}${CORE}`;

// favicon – רק הסיר, בלי טקסט
writeFileSync(
  join(pub, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220"><rect x="-110" y="-110" width="220" height="220" rx="52" fill="#fbf0de"/>${BLOOM(true)}</svg>\n`,
);

/** safe = כמה מהקנבס הפרח תופס (למסכה צריך להשאיר שוליים) */
const html = (size, { safe }) => `<!doctype html><html><head><style>
*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden}
.bg{width:100%;height:100%;background:radial-gradient(circle at 50% 38%,#fffaf2 0,#f8ecd9 55%,#efd5b4 100%);display:grid;place-items:center}
svg{width:${Math.round(size * safe)}px;height:${Math.round(size * safe)}px;filter:drop-shadow(0 ${Math.round(size * 0.025)}px ${Math.round(size * 0.04)}px rgba(158,74,47,.28))}
</style></head><body><div class="bg"><svg viewBox="-100 -100 200 200">${BLOOM(true)}</svg></div></body></html>`;

const targets = [
  ['icon-192.png', 192, { safe: 0.78 }],
  ['icon-512.png', 512, { safe: 0.78 }],
  ['icon-maskable-512.png', 512, { safe: 0.6 }],
  ['apple-touch-icon.png', 180, { safe: 0.78 }],
];

const browser = await chromium.launch();
for (const [name, size, opts] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(html(size, opts));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(pub, name), omitBackground: true });
  await page.close();
  console.log('✓', name);
}
// מסכי פתיחה לאייפון (apple-touch-startup-image) – בלי זה נראה מסך לבן בפתיחת האפליקציה
const font700 = readFileSync(join(root, 'node_modules/@fontsource/frank-ruhl-libre/files/frank-ruhl-libre-hebrew-900-normal.woff2')).toString('base64');
const SPLASHES = [
  [440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3],
  [390, 844, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2],
  [420, 912, 3], // iPhone Air
  [414, 896, 3], // iPhone 11 Pro Max / XS Max
];
mkdirSync(join(pub, 'splash'), { recursive: true });
const links = [];
for (const [w, h, ratio] of SPLASHES) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: ratio });
  await page.setContent(`<!doctype html><html dir="rtl"><head><style>
@font-face{font-family:F;src:url(data:font/woff2;base64,${font700}) format('woff2');font-weight:900}
*{margin:0}body{width:${w}px;height:${h}px;background:radial-gradient(circle at 50% 35%,#ffffff 0,#fbf6ee 55%,#f4ece0 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:32px;box-sizing:border-box}
.b{width:112px;height:112px;display:grid;place-items:center}
svg{width:112px;height:112px;overflow:visible}
.t{font-family:F;font-weight:900;font-size:clamp(37px, ${Math.round(w * 0.094)}px, 54px);color:#9e4a2f;margin-top:18px}
.s{font-family:-apple-system,Arial;font-size:20px;color:#55622c;max-width:340px;margin:12px auto 0;line-height:1.5}
</style></head><body><div class="b"><svg viewBox="-100 -100 200 200">${BLOOM(false)}</svg></div><div class="t">המטבח של אמא</div><div class="s">כל הטעמים, הריחות והמתכונים האהובים במקום אחד</div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const name = `splash/iphone-${w * ratio}x${h * ratio}.png`;
  await page.screenshot({ path: join(pub, name) });
  await page.close();
  links.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)" href="/${name}" />`);
  console.log('✓', name);
}
console.log('\nתגיות ל-index.html:\n' + links.join('\n'));

// תמונת תצוגה מקדימה לקישור (WhatsApp, iMessage וכו') – og:image בגודל 1200×630
{
  const rubik = readFileSync(join(root, 'node_modules/@fontsource/rubik/files/rubik-hebrew-500-normal.woff2')).toString('base64');
  const art = (k) => readFileSync(join(root, `src/assets/art/${k}.svg`), 'utf8');
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html dir="rtl"><head><style>
@font-face{font-family:F;src:url(data:font/woff2;base64,${font700}) format('woff2');font-weight:900}
@font-face{font-family:R;src:url(data:font/woff2;base64,${rubik}) format('woff2');font-weight:500}
*{margin:0}html{background:#fbf6ee;overflow:hidden}body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(circle at 50% 30%,#ffffff 0,#fbf6ee 50%,#f1e4d1 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;position:relative}
.b svg{width:150px;height:150px;overflow:visible}
.t{font-family:F;font-weight:900;font-size:92px;line-height:1.1;color:#9e4a2f;margin-top:14px}
.s{font-family:R;font-weight:500;font-size:34px;color:#55622c;margin-top:14px}
.p{position:absolute;bottom:-28px;width:210px;height:210px}
.p svg{width:100%;height:100%}
</style></head><body>
<div class="p" style="right:-6px;transform:rotate(-6deg)">${art('shakshuka')}</div>
<div class="p" style="left:-6px;transform:rotate(6deg)">${art('challah')}</div>
<div class="b"><svg viewBox="-100 -100 200 200">${BLOOM(true)}</svg></div>
<div class="t">המטבח של אמא</div>
<div class="s">כל הטעמים, הריחות והמתכונים האהובים במקום אחד</div>
</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(pub, 'og-image.jpg'), type: 'jpeg', quality: 86 });
  await page.close();
  console.log('✓ og-image.jpg');
}

await browser.close();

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

// favicon – רק הסיר, בלי טקסט
writeFileSync(
  join(pub, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#fbf0de"/>${LOGO}</svg>\n`,
);

/** safe = כמה מהקנבס הלוגו+טקסט תופסים (למסכה צריך להשאיר שוליים) */
const html = (size, { rounded, safe, text }) => `<!doctype html><html dir="rtl"><head><style>
@font-face{font-family:F;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:900}
*{margin:0;box-sizing:border-box}
body{width:${size}px;height:${size}px;overflow:hidden;background:transparent}
.bg{width:100%;height:100%;border-radius:${rounded ? size * 0.22 : 0}px;
  background:radial-gradient(circle at 50% 30%,#fffaf2 0,#f8ecd9 55%,#efd5b4 100%);
  display:flex;flex-direction:column;align-items:center;justify-content:center}
.inner{width:${safe * 100}%;display:flex;flex-direction:column;align-items:center}
svg{width:${text ? 74 : 92}%;height:auto;display:block;margin-top:${text ? -4 : 0}%}
.t{font-family:F;font-weight:900;color:#9e4a2f;font-size:${size * safe * 0.165}px;line-height:1;margin-top:${size * safe * 0.01}px;white-space:nowrap}
</style></head><body><div class="bg"><div class="inner">
<svg viewBox="8 6 84 88">${LOGO}</svg>${text ? '<div class="t">המטבח של אמא</div>' : ''}
</div></div></body></html>`;

const targets = [
  ['icon-192.png', 192, { rounded: false, safe: 0.86, text: true }],
  ['icon-512.png', 512, { rounded: false, safe: 0.86, text: true }],
  ['icon-maskable-512.png', 512, { rounded: false, safe: 0.68, text: true }],
  ['apple-touch-icon.png', 180, { rounded: false, safe: 0.86, text: true }],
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
];
mkdirSync(join(pub, 'splash'), { recursive: true });
const links = [];
for (const [w, h, ratio] of SPLASHES) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: ratio });
  await page.setContent(`<!doctype html><html dir="rtl"><head><style>
@font-face{font-family:F;src:url(data:font/woff2;base64,${font700}) format('woff2');font-weight:900}
*{margin:0}body{width:${w}px;height:${h}px;background:#fbf6ee;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
svg{width:${Math.round(w * 0.36)}px}
.t{font-family:F;font-weight:900;font-size:${Math.round(w * 0.11)}px;color:#9e4a2f}
.s{font-family:-apple-system,Arial;font-size:${Math.round(w * 0.042)}px;color:#55622c}
</style></head><body><svg viewBox="8 6 84 88">${LOGO}</svg><div class="t">המטבח של אמא</div><div class="s">כל הטעמים במקום אחד ❤️</div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const name = `splash/iphone-${w * ratio}x${h * ratio}.png`;
  await page.screenshot({ path: join(pub, name) });
  await page.close();
  links.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)" href="/${name}" />`);
  console.log('✓', name);
}
console.log('\nתגיות ל-index.html:\n' + links.join('\n'));

await browser.close();

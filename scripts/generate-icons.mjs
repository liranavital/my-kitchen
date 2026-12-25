// יוצר את אייקון האפליקציה, מסכי הפתיחה לאייפון ותמונת הקישור, בצבעים של האפליקציה.
// הרצה: npm run icons   (דורש Chromium של Playwright)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// require (ולא import) כדי לכבד NODE_PATH כשה-Playwright מותקן גלובלית
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const fontData = (file) => readFileSync(join(root, 'node_modules/@fontsource', file)).toString('base64');
const FONTS = `
@font-face{font-family:F;src:url(data:font/woff2;base64,${fontData('frank-ruhl-libre/files/frank-ruhl-libre-hebrew-900-normal.woff2')}) format('woff2');font-weight:900}
@font-face{font-family:R;src:url(data:font/woff2;base64,${fontData('rubik/files/rubik-hebrew-500-normal.woff2')}) format('woff2');font-weight:500}`;

// הפרח, כמו ב-src/components/Bloom.tsx: הסמל של האפליקציה, על שם פרח
const around = (n, turn, draw) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i + turn})">${draw}</g>`).join('');
const seeds = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2;
  return `<circle cx="${(Math.cos(a) * 12).toFixed(1)}" cy="${(Math.sin(a) * 12).toFixed(1)}" r="2.2" fill="#a8782a" opacity=".55"/>`;
}).join('');
const BLOOM = `<defs>
  <radialGradient id="bb" cx="0" cy="0" r="1"><stop offset="0%" stop-color="#f6b49a"/><stop offset="100%" stop-color="#d4573e"/></radialGradient>
  <linearGradient id="bf" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#f08a6b"/><stop offset="100%" stop-color="#fbd3c1"/></linearGradient>
  <radialGradient id="bc" cx="0.35" cy="0.35" r="0.75"><stop offset="0%" stop-color="#ffe9a8"/><stop offset="60%" stop-color="#e8c46a"/><stop offset="100%" stop-color="#c9a24a"/></radialGradient>
</defs>${around(8, 22.5, '<path d="M0 0C-22-20-26-62 0-86C26-62 22-20 0 0Z" fill="url(#bb)"/>')}${around(8, 0, '<path d="M0 0C-17-15-20-47 0-66C20-47 17-15 0 0Z" fill="url(#bf)"/><path d="M0-8C-3-22-3-40 0-52" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" fill="none"/>')}<circle r="22" fill="url(#bc)"/>${seeds}<circle cx="-6" cy="-7" r="6" fill="#fff" opacity=".35"/>`;

/** הקיר, המדף והמפה המשובצת של האפליקציה (src/styles/tokens.css). u = יחידת הגודל */
const WALL = '#f7e4bf';
const kitchen = (u, tile) => `
.wall{position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,.5) ${u}px,transparent 0) 0 0/100% ${tile}px,linear-gradient(90deg,rgba(255,255,255,.5) ${u}px,transparent 0) 0 0/${tile}px 100%,${WALL}}
.shelf{position:absolute;inset-inline:0;background:linear-gradient(#d3a26e 22%,#b57f4c 0,#b57f4c 78%,#8d5d33 0)}
.cloth{position:absolute;inset-inline:0;bottom:0;background:#fffaf1}
.cloth::before,.cloth::after{content:'';position:absolute;inset:0}
.cloth::before{background:repeating-linear-gradient(90deg,rgba(190,66,40,.42) 0 var(--c),transparent 0 calc(var(--c)*2))}
.cloth::after{background:repeating-linear-gradient(rgba(190,66,40,.42) 0 var(--c),transparent 0 calc(var(--c)*2))}`;

writeFileSync(
  join(pub, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><rect x="-100" y="-100" width="200" height="200" rx="46" fill="${WALL}"/><g transform="scale(1.04)">${BLOOM}</g></svg>\n`,
);

/** flower = כמה מהרוחב הפרח תופס. באנדרואיד (maskable) השוליים נחתכים, ולכן שם הוא קטן יותר */
const icon = (size, flower) => `<!doctype html><html><head><style>
*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden;position:relative}
${kitchen(size / 170, size / 5)}
.shelf{top:80%;height:5.5%}.cloth{height:14.5%;--c:${size * 0.0484}px}
svg{position:absolute;left:50%;top:${flower > 0.7 ? 42 : 46}%;width:${size * flower}px;height:${size * flower}px;transform:translate(-50%,-50%);filter:drop-shadow(0 ${size * 0.02}px ${size * 0.03}px rgba(110,50,20,.3))}
</style></head><body><div class="wall"></div><div class="cloth"></div><div class="shelf"></div><svg viewBox="-88 -88 176 176">${BLOOM}</svg></body></html>`;

const browser = await chromium.launch();
async function shoot(name, { width, height, ratio = 1, html, ...options }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(pub, name), ...options });
  await page.close();
  console.log('✓', name);
}

for (const [name, size, flower] of [
  ['icon-192.png', 192, 0.76],
  ['icon-512.png', 512, 0.76],
  ['icon-maskable-512.png', 512, 0.6],
  ['apple-touch-icon.png', 180, 0.76],
])
  await shoot(name, { width: size, height: size, html: icon(size, flower) });

// מסכי פתיחה לאייפון. בלעדיהם רואים מסך לבן בזמן שהאפליקציה נפתחת. רקע אחיד, כדי שהקבצים יהיו קטנים
const SPLASHES = [
  [440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3],
  [390, 844, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2],
  [420, 912, 3], // iPhone Air
  [414, 896, 3], // iPhone 11 Pro Max / XS Max
];
mkdirSync(join(pub, 'splash'), { recursive: true });
const links = [];
for (const [w, h, ratio] of SPLASHES) {
  const name = `splash/iphone-${w * ratio}x${h * ratio}.png`;
  await shoot(name, {
    width: w,
    height: h,
    ratio,
    html: `<!doctype html><html dir="rtl"><head><style>${FONTS}
*{margin:0}body{width:${w}px;height:${h}px;background:#fbf4e8;display:grid;place-content:center;justify-items:center;gap:22px}
svg{width:190px;height:190px}h1{font:900 ${Math.round(w * 0.105)}px F;color:#33231a}
</style></head><body><svg viewBox="-88 -88 176 176">${BLOOM}</svg><h1>המטבח של אמא</h1></body></html>`,
  });
  links.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)" href="/${name}" />`);
}
console.log('\nתגיות ל-index.html:\n' + links.join('\n'));

// מה שרואים כששולחים את הקישור ב-WhatsApp
const art = (file) => readFileSync(join(root, `src/assets/${file}.svg`), 'utf8');
await shoot('og-image.jpg', {
  width: 1200,
  height: 630,
  type: 'jpeg',
  quality: 86,
  html: `<!doctype html><html dir="rtl"><head><style>${FONTS}
*{margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;text-align:center}
${kitchen(3, 105)}
.shelf{top:494px;height:30px}.cloth{height:106px;--c:21.2px}
.b{position:absolute;top:34px;left:50%;width:170px;height:170px;transform:translateX(-50%)}
h1{position:absolute;inset-inline:0;top:212px;font:900 108px/1.1 F;color:#33231a}
p{position:absolute;inset-inline:0;top:344px;font:500 38px R;color:#6a5345}
.p{position:absolute;bottom:136px;width:250px}.p svg{display:block;width:100%;height:auto}
</style></head><body><div class="wall"></div><div class="cloth"></div><div class="shelf"></div>
<svg class="b" viewBox="-88 -88 176 176">${BLOOM}</svg>
<h1>המטבח של אמא</h1><p>כל המתכונים האהובים במקום אחד</p>
<div class="p" style="right:26px">${art('scene/pot')}</div><div class="p" style="left:26px">${art('scene/basket')}</div>
</body></html>`,
});

await browser.close();

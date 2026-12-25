// מצלם את כל המסכים ל-docs/screenshots, בשביל REPORT.md.
// הרצה: npm run build ואז npm run screenshots   (דורש Chromium של Playwright)
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const out = join(dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4390 } });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch();

/** טלפון חדש, בשעה קבועה, עם מה שצריך כדי שהמסך ייראה כמו באמצע שימוש */
async function phone({ scheme = 'light', size = 'normal', time = '2026-12-22T09:00:00+02:00', welcomed = true } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    colorScheme: scheme,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(time));
  await page.addInitScript(([w, s]) => {
    if (w) localStorage.setItem('mk:welcomed', '2');
    localStorage.setItem('mk:textSize', s);
  }, [welcomed, size]);
  await page.route('**/api/search*', (r) => r.fulfill({ json: { enabled: false } }));
  await page.goto(base);
  await page.waitForSelector('h1');
  return page;
}

async function shoot(page, name) {
  await page.waitForTimeout(400);
  // JPEG: צילום של מסך שלם שוקל פחות מ-100KB
  await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 80 });
  console.log('✓', name);
}
const go = async (page, path) => {
  await page.goto(`${base}#${path}`);
  await page.waitForSelector('h1, .cook-text');
};

const page = await phone();
await shoot(page, 'home');
await page.getByRole('searchbox').fill('עגב');
await shoot(page, 'search');
await page.getByRole('searchbox').fill('פיצה');
await shoot(page, 'search-idea');
await page.getByRole('searchbox').fill('');
await go(page, '/category/soups');
await shoot(page, 'category');
await go(page, '/recipe/seed-shakshuka');
await shoot(page, 'recipe');
await page.getByRole('heading', { name: 'מצרכים' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
await shoot(page, 'recipe-ingredients');
await page.getByRole('button', { name: 'לקניות' }).click();
await shoot(page, 'recipe-to-shopping');
await page.getByRole('dialog').locator('.btn-primary').click();
await go(page, '/shopping');
await page.locator('.shop-list label.ing').first().click();
await shoot(page, 'shopping');
await go(page, '/recipe/seed-shakshuka/cook');
await shoot(page, 'cook');
await page.getByRole('button', { name: /^טיימר ל/ }).first().click();
await page.getByRole('button', { name: 'הבא' }).click();
await shoot(page, 'cook-timer');
// מכאן בטלפון חדש, בלי הטיימר שרץ
const calm = await phone();
await go(calm, '/what');
await shoot(calm, 'what');
await calm.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
for (const chip of await calm.locator('.chips .chip').all().then((all) => all.slice(0, 6))) await chip.click();
await shoot(calm, 'what-at-home');
await go(calm, '/add');
await shoot(calm, 'add');
await calm.getByRole('button', { name: 'יש לי קישור או הודעה' }).click();
await shoot(calm, 'add-link');
await go(calm, '/');
await go(calm, '/add');
await calm.getByRole('button', { name: 'לחפש רעיון' }).click();
await shoot(calm, 'add-idea');
await go(calm, '/recipe/seed-challah/edit');
await shoot(calm, 'form');
await go(calm, '/settings');
await shoot(calm, 'settings');
await go(calm, '/recipe/seed-israeli-salad/cook');
while (await calm.getByRole('button', { name: 'הבא' }).isVisible()) await calm.getByRole('button', { name: 'הבא' }).click();
await calm.getByRole('button', { name: /סיימתי|סיום|מוכן/ }).first().click();
await shoot(calm, 'cook-finish');
await go(calm, '/recipe/seed-challah');
await calm.setViewportSize({ width: 794, height: 1123 });
await calm.emulateMedia({ media: 'print' });
await shoot(calm, 'print');

await shoot(await phone({ welcomed: false }), 'welcome');
const dark = await phone({ scheme: 'dark', time: '2026-12-25T18:30:00+02:00' });
await shoot(dark, 'home-shabbat-dark');
await go(dark, '/recipe/seed-chicken-soup');
await shoot(dark, 'recipe-dark');
await shoot(await phone({ size: 'xlarge' }), 'home-xlarge');
await shoot(await phone({ time: '2026-12-08T18:30:00+02:00' }), 'home-hanukkah');

await browser.close();
await server.close();
process.exit(0);

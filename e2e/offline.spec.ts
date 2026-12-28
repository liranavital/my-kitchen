import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { headersFor, readHeaders } from '../server/pagesHeaders';
import { go, isBlocked, sheetGone } from './app';

/**
 * האפליקציה המותקנת, עם service worker אמיתי ושרת משלה:
 * לסגור אותו = אין אינטרנט, ולשנות את מה שהוא מגיש = גרסה חדשה.
 */
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

interface Phone {
  page: Page;
  goOffline: () => Promise<void>;
  publishNewVersion: () => Promise<void>;
}

/** אותן כותרות כמו באתר: אסור שהן יחסמו את ה-service worker */
const HEADERS = readHeaders(readFileSync('public/_headers', 'utf8'));

const test = base.extend<{ phone: Phone }>({
  serviceWorkers: 'allow',
  phone: async ({ page, context, browserName }, use) => {
    let version = 1;
    const server: Server = createServer(async (req, res) => {
      const path = new URL(req.url!, 'http://x').pathname;
      try {
        if (path.startsWith('/api/')) throw new Error('no functions here');
        const file = path === '/' ? '/index.html' : path;
        let body: Buffer | string = await readFile(join('dist', file));
        if (version > 1 && file === '/index.html') body = body.toString().replace('<head>', '<head><meta name="version" content="2">');
        if (version > 1 && file === '/sw.js') body = body.toString().replace(/(url:"index\.html",revision:")\w+/, '$1version2').replace(/("url":"index\.html","revision":")\w+/, '$1version2');
        res.writeHead(200, { ...headersFor(HEADERS, path), 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((done) => server.listen(0, done));
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => isBlocked(m.text()) && errors.push(m.text()));
    await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
    // הכול ירד, וה-service worker כבר מגיש
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    const close = () =>
      new Promise<void>((done) => {
        server.close(() => done());
        server.closeAllConnections();
      });
    await use({
      page,
      goOffline: async () => {
        await close();
        if (browserName !== 'webkit') return context.setOffline(true);
        // ב-WebKit הכלי חוסם גם את מה ש-service worker מגיש, ואז שום דף לא נפתח. השרת סגור באמת, ורק הסימן של הטלפון חסר
        const offline = () => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
        await page.addInitScript(offline);
        await page.evaluate(offline);
      },
      publishNewVersion: async () => {
        version = 2;
        await page.evaluate(async () => {
          const app = (await navigator.serviceWorker.getRegistration())!;
          await app.update();
          const next = app.waiting ?? app.installing!;
          if (next.state !== 'installed') await new Promise((done) => next.addEventListener('statechange', () => next.state === 'installed' && done(null)));
        });
      },
    });
    if (server.listening) await close();
    expect(errors).toEqual([]);
  },
});

const version = (page: Page) => page.evaluate(() => document.querySelector('meta[name=version]')?.getAttribute('content') ?? '1');
const setVisible = (page: Page, state: 'hidden' | 'visible') =>
  page.evaluate((s) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

test('בלי אינטרנט בכלל: הספר, האיורים, האותיות, הבישול וההוספה עובדים', async ({ phone: { page, goOffline } }) => {
  await goOffline();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();

  await go(page, '/recipe/seed-shakshuka');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/שקשוקה/);
  await expect.poll(() => page.locator('.recipe-hero img').first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const fonts = await page.evaluate(async () => {
    const names = ['Rubik', 'Frank Ruhl Libre', 'Playpen Sans Hebrew'];
    await Promise.all(names.map((f) => document.fonts.load(`700 20px "${f}"`, 'שלום')));
    return names.filter((f) => ![...document.fonts].some((face) => face.family.replaceAll('"', '') === f && face.status === 'loaded'));
  });
  expect(fonts).toEqual([]);

  await page.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await page.getByRole('button', { name: 'הבא' }).click();
  await expect(page.getByText('שלב 2 מתוך')).toBeVisible();

  await go(page, '/add');
  await page.getByRole('button', { name: /לכתוב מתכון/ }).click();
  await page.getByLabel('איך קוראים למתכון?').fill('עוגה של טיסה');
  await page.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('עוגה של טיסה');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('עוגה של טיסה');
});

test('בלי אינטרנט, קישור אומר בדיוק את זה, ורעיונות מהאפליקציה עדיין שם', async ({ phone: { page, goOffline } }) => {
  await goOffline();
  await page.reload();
  await go(page, '/add');
  await page.getByRole('button', { name: /שלחו לי מתכון/ }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('https://www.recipes-example.com/kugel');
  await page.getByRole('button', { name: 'להמשיך' }).click();
  await expect(page.getByRole('alert')).toContainText('אין כרגע אינטרנט');
  await page.getByRole('button', { name: 'סגירה' }).click();
  await page.getByRole('button', { name: /לחפש רעיון/ }).click();
  await expect(page.locator('.idea').first()).toBeVisible();
});

test('גרסה חדשה מחכה שהיא תסיים: לא באמצע כתיבה, לא בזמן טיימר, ורק כשלא רואים', async ({ phone: { page, publishNewVersion } }) => {
  const mark = () => page.evaluate(() => void ((window as unknown as { same: boolean }).same = true));
  const same = () => page.evaluate(() => (window as unknown as { same?: boolean }).same === true);
  await go(page, '/new/mid');
  await page.getByLabel('איך קוראים למתכון?').fill('באמצע המילה');
  await mark();
  await publishNewVersion();

  // הטופס פתוח: גם כשיצאה לוואטסאפ וחזרה, שום דבר לא קפץ
  for (const state of ['hidden', 'visible'] as const) await setVisible(page, state);
  await expect(page.getByLabel('איך קוראים למתכון?')).toHaveValue('באמצע המילה');
  expect(await same()).toBe(true);

  // בבית, אבל טיימר רץ
  await go(page, '/recipe/seed-shakshuka/cook');
  await page.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  await go(page, '/');
  await expect(page.getByRole('region', { name: 'טיימרים' })).toBeVisible();
  for (const state of ['hidden', 'visible'] as const) await setVisible(page, state);
  expect(await same()).toBe(true);
  await page.getByRole('region', { name: 'טיימרים' }).getByRole('button').click();
  await page.getByRole('button', { name: 'לא צריך יותר את הטיימר' }).click();
  await sheetGone(page);

  // בבית, והכול רגוע: כל עוד היא מסתכלת לא מחליפים
  expect(await version(page)).toBe('1');
  await setVisible(page, 'hidden');
  await expect.poll(() => version(page).catch(() => 'טוען')).toBe('2');
  await expect(page.getByRole('button', { name: /התחלת לכתוב. להמשיך\?/ })).toContainText('באמצע המילה');
});

test.describe('גרסה חדשה לא נכנסת כשמשהו פתוח מעל הספר', () => {
  const mark = (page: Page) => page.evaluate(() => void ((window as unknown as { same: boolean }).same = true));
  const same = (page: Page) => page.evaluate(() => (window as unknown as { same?: boolean }).same === true);
  /** יצאה וחזרה: בכל יציאה האפליקציה בודקת אם אפשר להתחלף. ההחלפה עצמה לוקחת רגע, ולכן גם מחכים */
  const stays = async (page: Page) => {
    await setVisible(page, 'hidden');
    await page.waitForTimeout(1500);
    expect(await same(page)).toBe(true);
    expect(await version(page)).toBe('1');
    await setVisible(page, 'visible');
  };
  const swaps = async (page: Page) => {
    await setVisible(page, 'hidden');
    await expect.poll(() => version(page).catch(() => 'טוען')).toBe('2');
  };

  test('חלון של הספר. וכשהוא נסגר ברגע היציאה, הגרסה נכנסת ביציאה הבאה', async ({ phone: { page, publishNewVersion } }) => {
    await go(page, '/recipe/seed-shakshuka');
    await page.getByRole('button', { name: 'לשלוח', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await mark(page);
    await publishNewVersion();
    await stays(page);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'סגירה' }).click();
    await sheetGone(page);
    await swaps(page);
  });

  test('מילה שהוקלדה ועוד לא נוספה, גם כשהמקלדת כבר סגורה', async ({ phone: { page, publishNewVersion } }) => {
    await go(page, '/shopping');
    const field = page.getByLabel('מה להוסיף לרשימה?');
    await field.fill('חלב 3%');
    await field.blur();
    await mark(page);
    await publishNewVersion();
    await stays(page);
    await expect(field).toHaveValue('חלב 3%');
    await page.getByRole('button', { name: 'להוסיף', exact: true }).click();
    await page.getByRole('heading', { level: 1 }).click();
    await swaps(page);
  });

  test('בחירת תמונה: האפליקציה מוסתרת, והתמונה שבחרה נכנסת', async ({ phone: { page, publishNewVersion } }) => {
    // בכל מקום שיש בו היום בורר ההחלפה עצורה גם מסיבה אחרת (חלון, טופס). לכן בורר במסך הבית, נסתר ומאחורי כפתור כמו באפליקציה
    await page.evaluate(() => {
      const input = Object.assign(document.createElement('input'), { type: 'file', hidden: true });
      const button = Object.assign(document.createElement('button'), { id: 'picker', onclick: () => input.click() });
      button.textContent = 'תמונה';
      document.body.prepend(button, input);
    });
    await mark(page);
    await publishNewVersion();
    const choosing = page.waitForEvent('filechooser');
    await page.locator('#picker').click();
    const chooser = await choosing;
    await stays(page);
    await chooser.setFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') });
    await swaps(page);
  });

  test('שליחה: עד שהיא בחרה למי, ואז אפשר', async ({ phone: { page, publishNewVersion } }) => {
    await page.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = () => new Promise<void>((done) => void ((window as unknown as { finish: () => void }).finish = done));
    });
    await go(page, '/settings');
    await mark(page);
    await publishNewVersion();
    await page.getByRole('button', { name: 'לשלוח עותק' }).click();
    await page.waitForFunction(() => 'finish' in window);
    await stays(page);
    await page.evaluate(() => (window as unknown as { finish: () => void }).finish());
    await expect(page.getByText('עותק אחרון: היום')).toBeVisible();
    await swaps(page);
  });
});

test('חלון אחר החליף גרסה: החלון שהיא כותבת בו לא נטען מחדש עד שהיא מסיימת', async ({ phone: { page, publishNewVersion }, context }) => {
  const other = await context.newPage();
  await other.goto(new URL('/', page.url()).href);
  await expect(other.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await go(page, '/new/mid');
  await page.getByLabel('איך קוראים למתכון?').fill('באמצע המילה');
  const replaced = page.evaluate(() => new Promise<void>((done) => navigator.serviceWorker.addEventListener('controllerchange', () => done())));
  await publishNewVersion();
  await setVisible(other, 'hidden');
  await replaced;
  await expect.poll(() => version(other).catch(() => 'טוען')).toBe('2');
  await expect(page.getByLabel('איך קוראים למתכון?')).toHaveValue('באמצע המילה');
  await go(page, '/');
  await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  expect(await version(page)).toBe('1');

  await setVisible(page, 'hidden');
  await expect.poll(() => version(page).catch(() => 'טוען')).toBe('2');
});

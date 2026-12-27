import type { Page } from '@playwright/test';
import { FIXTURES } from '../src/test/fixtures';
import { expect, opened, test } from './app';

/** ספר של שנים: 300 מתכונים, ולכל אחד תמונה בגודל שהאפליקציה שומרת (lib/image.ts) */

const RECIPES = 300;
/** כמה מותר לה לחכות מהלחיצה על הסמל ועד שרואים את המתכונים */
const LONGEST_MS = 2000;
/** טלפון ישן איטי מהמחשב הזה. ‏4 הוא מה שמקובל ככלי הבדיקה של כרום */
const SLOWER = 4;

/** מצייר את התמונות בתוך הדף וכותב ישר לספר. כל תמונה שונה מהאחרות, כמו צילומים אמיתיים */
const fillBigBook = (page: Page) =>
  page.evaluate(
    async ({ count, fixtures }) => {
      const photo = (seed: number) => {
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 900;
        const pen = canvas.getContext('2d')!;
        const pixels = pen.createImageData(1200, 900);
        let n = seed * 7919 + 1;
        for (let i = 0; i < pixels.data.length; i += 4) {
          n = (n * 1103515245 + 12345) & 0x7fffffff;
          const grain = (n >> 16) % 28;
          pixels.data[i] = 120 + grain + 60 * Math.sin(i / 90000 + seed);
          pixels.data[i + 1] = 90 + grain + 50 * Math.cos(i / 70000 + seed);
          pixels.data[i + 2] = 60 + grain;
          pixels.data[i + 3] = 255;
        }
        pen.putImageData(pixels, 0, 0);
        // במקום הסימון של סוף הטקסט, אפסים אחרי סוף התמונה. כך אפשר להוסיף אחריה עוד אותיות
        return canvas.toDataURL('image/jpeg', 0.82).replaceAll('=', 'A');
      };
      const photos = Array.from({ length: 12 }, (_, i) => photo(i));
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('my-kitchen');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction('recipes', 'readwrite');
        const store = t.objectStore('recipes');
        store.clear();
        for (let i = 0; i < count; i++) {
          const from = fixtures[i % fixtures.length];
          const at = Date.UTC(2026, 0, 1) + i * 3_600_000;
          // מה שבא אחרי סוף ה-JPEG לא נראה, ורק עושה כל תמונה לאחרת
          store.put({ ...from, id: `big-${i}`, title: `${from.title} ${i + 1}`, image: photos[i % photos.length] + String(i).padStart(8, '0'), createdAt: at, updatedAt: at });
        }
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      db.close();
      return photos.reduce((sum, p) => sum + p.length, 0) / photos.length;
    },
    { count: RECIPES, fixtures: FIXTURES },
  );

/** בשבת ההצעה להיום בודקת את כל ימי השבוע שעברו, וזה היום הכי איטי. בלי השעון של Playwright, שמחליף גם את performance.now */
const onSaturday = (page: Page) =>
  page.addInitScript(() => {
    const shift = new Date('2026-12-26T12:00:00+02:00').getTime() - Date.now();
    const Real = Date;
    window.Date = new Proxy(Real, {
      construct: (_, args: []) => (args.length ? new Real(...args) : new Real(Real.now() + shift)),
      get: (_, key) => (key === 'now' ? () => Real.now() + shift : Reflect.get(Real, key)),
    });
  });

/** מודד בתוך הדף, מהרגע שהטעינה התחילה: מתי המתכונים על המסך, ומתי גם התמונות שרואים */
const watchOpening = (page: Page) =>
  page.addInitScript(() => {
    const seen: { cards?: number; photos?: number } = ((window as unknown as { opening: object }).opening = {});
    const look = () => {
      const cards = [...document.querySelectorAll('.recipe-grid .recipe-card')];
      if (cards.length > 0) {
        seen.cards ??= performance.now();
        const visible = [...document.querySelectorAll<HTMLImageElement>('img.recipe-img')].filter((img) => img.getBoundingClientRect().top < innerHeight);
        if (visible.length > 0 && visible.every((img) => img.complete && img.naturalWidth > 0)) {
          // התמונה הגיעה, ועכשיו מחכים שהיא גם תצויר
          void Promise.all(visible.map((img) => img.decode())).then(() => requestAnimationFrame(() => (seen.photos = performance.now())));
          return;
        }
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

const opening = async (page: Page) => {
  await page.waitForFunction(() => (window as unknown as { opening: { photos?: number } }).opening.photos);
  return page.evaluate(() => (window as unknown as { opening: { cards: number; photos: number } }).opening);
};

test('ספר של 300 מתכונים עם תמונות נפתח תוך 2 שניות, גם בטלפון איטי', async ({ app, browserName }) => {
  test.setTimeout(120_000);
  const size = await fillBigBook(app);
  await onSaturday(app);
  await watchOpening(app);
  // רק ב-Chromium אפשר להאט את המעבד. במנוע של האייפון נבדק אותו דבר בלי ההאטה
  if (browserName === 'chromium') await (await app.context().newCDPSession(app)).send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
  const times: { cards: number; photos: number }[] = [];
  for (let run = 0; run < 3; run++) {
    await app.reload();
    times.push(await opening(app));
  }
  console.log(browserName, `תמונה ממוצעת ${Math.round(size / 1024)}KB`, times.map((t) => `${Math.round(t.cards)}/${Math.round(t.photos)}`).join(' '));
  await opened(app);
  await expect(app.locator('.recipe-grid .recipe-card')).toHaveCount(RECIPES);
  // המחשב משותף, והרצה אחת יכולה להיתקע. האמצעית מבין השלוש
  expect(times.map((t) => t.photos).sort((a, b) => a - b)[1]).toBeLessThan(LONGEST_MS);

  // והתמונות שלא נטענו בפתיחה מגיעות כשגוללים אליהן, וכשחוזרים ממתכון לאותו מקום
  const last = app.locator('.recipe-grid .recipe-card').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('img.recipe-img')).toBeVisible();
  await last.locator('.card-open').click();
  await expect(app.locator('img.recipe-hero')).toBeVisible();
  await app.goBack();
  await expect(last).toBeInViewport();
  await expect(last.locator('img.recipe-img')).toBeVisible();
});

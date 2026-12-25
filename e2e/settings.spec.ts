import type { Page } from '@playwright/test';
import { expect, go, test } from './app';
import { stored } from './phone';

const rootSize = (page: Page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe('קבלת הפנים', () => {
  test('מסך אחד, עם גודל אותיות שמשתנה מיד, והוא לא חוזר', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'שלום, פרח' })).toBeVisible();
    const before = await rootSize(page);
    await page.getByText('גדול מאוד').click();
    await expect(page.getByRole('radio', { name: 'גדול מאוד' })).toBeChecked();
    expect(await rootSize(page)).toBeCloseTo(before * 1.3, 1);
    await page.getByRole('button', { name: 'לספר המתכונים' }).click();
    await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
    expect(await rootSize(page)).toBeCloseTo(before * 1.3, 1);
  });

  test('נכנס גם בטלפון הקטן ביותר, באותיות הגדולות ביותר', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => localStorage.setItem('mk:textSize', 'xlarge'));
    await page.goto('/');
    const enter = page.getByRole('button', { name: 'לספר המתכונים' });
    await enter.scrollIntoViewIfNeeded();
    await expect(enter).toBeInViewport({ ratio: 1 });
    expect(await noSideScroll(page)).toBe(true);
  });

  test('מי שהכירה את הגרסה הקודמת רואה אותה פעם אחת, ויודעת מיד שהמתכונים שלה כאן', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'שלום, פרח' })).toBeVisible();
    await page.evaluate(() => localStorage.setItem('mk:welcomed', '1'));
    await page.reload();
    await expect(page.getByText('המתכונים שלך כאן, כמו שהשארת אותם')).toBeVisible();
    await expect(page.getByRole('button', { name: /כבר יש לי ספר/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'לספר המתכונים' }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  });

  test('היא לא עומדת לפני מתכון שנפתח מקישור, ומחכה בדף הבית', async ({ page }) => {
    await page.goto('/#/import/abcdefabcdefabcdefabcdef');
    await expect(page.getByRole('heading', { name: 'הקישור לא שלם' })).toBeVisible();
    await page.getByRole('button', { name: 'לספר המתכונים' }).click();
    await expect(page.getByRole('heading', { name: 'שלום, פרח' })).toBeVisible();
  });
});

test('גודל האותיות נשמר, והדוגמאות נשארות בגודל האמיתי שלהן', async ({ app }) => {
  await go(app, '/settings');
  const samples = () => app.locator('.text-size-sample').evaluateAll((all) => all.map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize))));
  const before = await samples();
  const base = await rootSize(app);
  await app.getByText('גדול', { exact: true }).click();
  expect(await rootSize(app)).toBeCloseTo(base * 1.15, 1);
  expect(await samples()).toEqual(before);
  await app.reload();
  await expect(app.getByRole('radio', { name: 'גדול', exact: true })).toBeChecked();
  expect(await rootSize(app)).toBeCloseTo(base * 1.15, 1);
});

test('מסמך שהוא לא עותק מקבל הסבר פשוט, והספר לא משתנה', async ({ app }) => {
  await go(app, '/settings');
  await app.getByRole('button', { name: 'להחזיר מתוך עותק' }).click();
  await app.getByLabel('בחירת עותק').setInputFiles({ name: 'חשבונית.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 שלום') });
  await expect(app.getByRole('alert')).toHaveText('זה לא עותק של הספר. אפשר לבחור אחר.');
  await expect(app.getByRole('button', { name: 'להחזיר לספר' })).toHaveCount(0);
});

test('הטלפון שומר עותק לבד, ואפשר להחזיר ממנו מתכון שחסר', async ({ app }) => {
  await expect.poll(async () => (await stored(app, 'snapshots')).length, { timeout: 15_000 }).toBe(1);
  // הספר התרוקן ממתכון אחד, והעותק של היום עוד זוכר אותו
  await app.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('my-kitchen');
        req.onsuccess = () => {
          const t = req.result.transaction('recipes', 'readwrite');
          t.objectStore('recipes').delete('seed-shakshuka');
          t.oncomplete = () => {
            req.result.close();
            resolve();
          };
        };
      }),
  );
  await app.reload();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await go(app, '/settings');
  await app.getByRole('button', { name: 'להחזיר מתוך עותק' }).click();
  await app.getByRole('button', { name: /^היום/ }).click();
  await expect(app.getByText('מתכון אחד יחזור לספר')).toBeVisible();
  await app.getByRole('button', { name: 'להחזיר לספר' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'נוסף מתכון אחד' })).toBeVisible();
  await go(app, '/');
  await expect(app.locator('.recipe-card', { hasText: 'שקשוקה' })).toHaveCount(1);
});

test('עותק שנשלח דרך הטלפון נרשם, וביטול לא נרשם', async ({ app }) => {
  await app.evaluate(() => {
    const w = window as unknown as { cancel: boolean; sent: string[] };
    w.cancel = true;
    w.sent = [];
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      if (w.cancel) throw new DOMException('', 'AbortError');
      w.sent.push(data!.files![0].name);
    };
  });
  await go(app, '/settings');
  const send = app.getByRole('button', { name: 'לשלוח עותק' });
  await send.click();
  await expect(send).toBeEnabled();
  await expect(app.getByText('עוד לא שלחת עותק')).toBeVisible();
  await app.evaluate(() => void ((window as unknown as { cancel: boolean }).cancel = false));
  await send.click();
  await expect(app.getByText('עותק אחרון: היום')).toBeVisible();
  expect(await app.evaluate(() => (window as unknown as { sent: string[] }).sent)).toHaveLength(1);
});

test('הוספה למסך הבית: כפתור אחד כשהטלפון מאפשר, אחרת שלושה צעדים', async ({ app }) => {
  await go(app, '/settings');
  await expect(app.locator('.install-steps')).toBeHidden();
  await app.getByText('איך עושים את זה?').click();
  await expect(app.locator('.install-steps li')).toHaveCount(3);
  await expect(app.locator('.install-steps')).toBeVisible();
  await app.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt'), { prompt: async () => undefined, userChoice: Promise.resolve({ outcome: 'accepted' }) });
    window.dispatchEvent(e);
  });
  await app.getByRole('button', { name: 'להוסיף למסך הבית' }).click();
  await expect(app.getByText('האפליקציה מחכה לך במסך הבית')).toBeVisible();
});

test('באייפון, מי שכבר כתבה מתכונים בדפדפן מקבלת אזהרה לפני שהיא עוברת לאפליקציה', async ({ app }) => {
  await app.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/604.1' }));
  await app.reload();
  await go(app, '/settings');
  const warning = app.getByText('המתכונים שכתבת כאן לא עוברים לשם לבד');
  await expect(app.locator('.install-steps')).toContainText('שיתוף');
  await expect(warning).toHaveCount(0);
  await go(app, '/recipe/seed-shakshuka/edit');
  await app.getByLabel('איך קוראים למתכון?').fill('השקשוקה שלי');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app).not.toHaveURL(/edit/);
  await go(app, '/settings');
  await expect(warning).toBeVisible();
});

for (const width of [320, 390])
  test(`ההגדרות ברוחב ${width} באותיות גדולות מאוד: אין גלילה לרוחב`, async ({ app }) => {
    await app.setViewportSize({ width, height: 700 });
    await go(app, '/settings');
    await app.getByText('גדול מאוד').click();
    expect(await noSideScroll(app)).toBe(true);
  });

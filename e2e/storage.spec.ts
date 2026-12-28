import type { Page } from '@playwright/test';
import { expect, go, sheetGone, test } from './app';
import { stored } from './phone';

const card = (page: Page, title: string) => page.locator('.recipe-card', { hasText: title });

/** תמונה אדומה קטנה, כמו צילום מהטלפון */
const photo = {
  name: 'photo.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'),
};

async function writeRecipe(page: Page, title: string, { notes = '', image = false } = {}) {
  await go(page, '/add');
  await page.getByRole('button', { name: /לכתוב מתכון/ }).click();
  await page.getByLabel('איך קוראים למתכון?').fill(title);
  if (notes) {
    await page.getByText('עוד פרטים').click();
    await page.getByLabel('ההערות שלי').fill(notes);
  }
  if (image) {
    await page.locator('input[type=file]').setInputFiles(photo);
    await expect(page.locator('.recipe-img[src^="data:image/"]')).toBeVisible();
  }
}

async function saveRecipe(page: Page, title: string) {
  await page.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title }).first()).toBeVisible();
  await expect(page).toHaveURL(/#\/recipe\//);
}

async function deleteOpenRecipe(page: Page) {
  await page.getByRole('button', { name: 'להוציא מהספר' }).click();
  await page.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(page.getByText('המתכון יצא מהספר')).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
}

/** כמו טלפון חדש: שום דבר לא נשאר */
async function wipePhone(page: Page) {
  await page.goto('/favicon.svg');
  await page.evaluate(async () => {
    localStorage.clear();
    for (const { name } of await indexedDB.databases())
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase(name!);
        req.onsuccess = () => resolve();
        req.onerror = req.onblocked = () => reject(new Error(`${name} was not deleted`));
      });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
}

test('מתכון שנשמר נמצא בספר גם אחרי שהאפליקציה נסגרה', async ({ app }) => {
  await writeRecipe(app, 'קציצות של פרח', { notes: 'הרבה פטרוזיליה' });
  await saveRecipe(app, 'קציצות של פרח');
  await app.goto('/');
  await app.reload();
  await card(app, 'קציצות של פרח').getByRole('button').first().click();
  await expect(app.getByText('הרבה פטרוזיליה')).toBeVisible();
});

test('מחיקה וביטול מיד', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await deleteOpenRecipe(app);
  await expect(card(app, 'שקשוקה')).toHaveCount(0);
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(card(app, 'שקשוקה')).toHaveCount(1);
  await app.reload();
  await expect(card(app, 'שקשוקה')).toHaveCount(1);
});

test('מתכון שנמחק חוזר מההגדרות גם אחרי שהאפליקציה נסגרה', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await deleteOpenRecipe(app);
  await app.reload();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(card(app, 'שקשוקה')).toHaveCount(0);
  await go(app, '/settings');
  await app.getByRole('button', { name: /להחזיר את שקשוקה/ }).click();
  await expect(app.getByText('המתכון חזר לספר')).toBeVisible();
  await expect(app.getByRole('heading', { name: 'מתכונים שהוצאת' })).toHaveCount(0);
  await go(app, '/');
  await expect(card(app, 'שקשוקה')).toHaveCount(1);
});

test('מתכון באמצע כתיבה מחכה אחרי שהאפליקציה נסגרה, ונעלם מהרשימה אחרי השמירה', async ({ app }) => {
  await writeRecipe(app, 'עוגת תפוזים', { notes: 'קליפה מגוררת', image: true });
  await expect.poll(() => draftTitles(app)).toEqual(['עוגת תפוזים']);
  await app.reload();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגת תפוזים');
  await expect(app.getByLabel('ההערות שלי')).toHaveValue('קליפה מגוררת');
  await expect(app.locator('.recipe-img[src^="data:image/"]')).toBeVisible();
  await saveRecipe(app, 'עוגת תפוזים');
  await app.reload();
  expect(await draftTitles(app)).toEqual([]);
});

test('עריכה של מתכון קיים באמצע מחכה גם היא', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/edit');
  await app.getByLabel('איך קוראים למתכון?').fill('שקשוקה עם פטה');
  await expect.poll(() => draftTitles(app)).toEqual(['שקשוקה עם פטה']);
  await app.reload();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('שקשוקה עם פטה');
});

test('שמירה שנכשלה אומרת את זה, משאירה את מה שנכתב, ולא מציגה את המתכון בספר', async ({ app }) => {
  await writeRecipe(app, 'מרק שלא נשמר');
  await breakRecipes(app);
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'לא הצלחתי לשמור' })).toBeVisible();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('מרק שלא נשמר');
  await go(app, '/');
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(card(app, 'מרק שלא נשמר')).toHaveCount(0);
});

test('לב שלא נשמר לא נראה כאילו נשמר, לא בהוספה ולא בהסרה', async ({ app }) => {
  const heart = (title: string) => card(app, title).getByRole('button', { name: /אהובים/ });
  await heart('שקשוקה').click();
  await expect(heart('שקשוקה')).toHaveAttribute('aria-pressed', 'true');
  await breakRecipes(app);
  for (const [title, before] of [['שקשוקה', 'true'], ['שניצל', 'false']]) {
    await heart(title).click();
    await expect(app.getByRole('status').filter({ hasText: 'לא הצלחתי לשמור' })).toBeVisible();
    await expect(heart(title)).toHaveAttribute('aria-pressed', before);
  }
});

test('ספר שלא נקרא אומר שהוא לא נפתח, ונפתח בניסיון הבא', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mk:welcomed', '2');
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function () {
      if (!(window as { healthy?: boolean }).healthy) throw new DOMException('test', 'UnknownError');
      return real.apply(this, arguments as unknown as [string, number]);
    };
  });
  await page.goto('/');
  // בתוך index.html מחכה הסבר שקוף עם אותה כותרת, למקרה שהאפליקציה לא עולה. הכפתור קיים רק כשהיא עלתה וניסתה
  const retry = page.getByRole('button', { name: 'לנסות שוב' });
  await expect(retry).toBeVisible();
  await expect(page.getByRole('heading', { name: 'הספר לא נפתח' })).toBeVisible();
  await page.evaluate(() => void ((window as { healthy?: boolean }).healthy = true));
  await retry.click();
  await expect(card(page, 'שקשוקה')).toHaveCount(1);
});

test('עותק שנשלח מחזיר הכול לטלפון חדש: תמונה, הערות ואהובים', async ({ app }) => {
  await writeRecipe(app, 'הקציצות של סבתא', { notes: 'הסוד: סודה', image: true });
  await saveRecipe(app, 'הקציצות של סבתא');
  await go(app, '/');
  await card(app, 'הקציצות של סבתא').getByRole('button', { name: /להוסיף לאהובים/ }).click();
  await expect(card(app, 'הקציצות של סבתא').getByRole('button', { name: /להוציא מהאהובים/ })).toBeVisible();

  await go(app, '/settings');
  await expect(app.getByText('עוד לא שלחת עותק')).toBeVisible();
  // השם נבדק בקישור עצמו: מחשב בלי עברית במערכת ההפעלה מחליף אותו ב-download
  const name = app.evaluate(() => new Promise((resolve) => document.addEventListener('click', (e) => e.target instanceof HTMLAnchorElement && resolve(e.target.download), true)));
  const downloading = app.waitForEvent('download');
  await app.getByRole('button', { name: 'לשלוח עותק' }).click();
  expect(await name).toMatch(/^המטבח של אמא .+\.json$/);
  const download = await downloading;
  // ירד לטלפון, אבל לא יצא ממנו: זה עוד לא עותק ששומר עליה
  await expect(app.getByText('עותק אחרון')).toHaveCount(0);
  await expect(app.getByRole('button', { name: 'כבר שלחתי אותו' })).toBeVisible();
  // ההסבר איפה העותק נשאר על המסך, ולא נעלם אחרי כמה שניות
  await expect(app.getByRole('status').filter({ hasText: 'למקום שנקרא הורדות' })).toContainText('המטבח של אמא - עותק של הספר');
  const path = await download.path();

  await wipePhone(app);
  await expect(card(app, 'הקציצות של סבתא')).toHaveCount(0);
  await go(app, '/settings');
  await app.getByRole('button', { name: 'להחזיר מתוך עותק' }).click();
  await app.getByLabel('בחירת עותק').setInputFiles(path);
  await expect(app.getByText(/^בעותק יש \d+ מתכונים, וכולם יהיו בספר$/)).toBeVisible();
  await expect(app.getByRole('dialog').getByText('הקציצות של סבתא')).toBeVisible();
  await app.getByRole('button', { name: 'להחזיר לספר' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'המתכונים שלך חזרו לספר' })).toBeVisible();

  await sheetGone(app); // רענון באמצע הסגירה של החלון נקטע על ידי הדפדפן
  await app.reload();
  await go(app, '/');
  const back = card(app, 'הקציצות של סבתא');
  await expect(back.getByRole('button', { name: /להוציא מהאהובים/ })).toBeVisible();
  await expect(back.locator('img[src^="data:image/"]')).toBeVisible();
  await back.getByRole('button').first().click();
  await expect(app.getByText('הסוד: סודה')).toBeVisible();
});

test('שינוי בחלון אחד מופיע מיד גם בחלון השני', async ({ app, context }) => {
  const other = await context.newPage();
  await other.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await other.goto('/');
  await expect(card(other, 'שקשוקה')).toHaveCount(1);
  await app.bringToFront();
  await go(app, '/recipe/seed-shakshuka');
  await deleteOpenRecipe(app);
  await expect(card(other, 'שקשוקה')).toHaveCount(0);
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(card(other, 'שקשוקה')).toHaveCount(1);
});

const draftTitles = async (page: Page) => (await stored<{ draft: { title: string } }>(page, 'drafts')).map((d) => d.draft.title);

/** מכאן והלאה הטלפון לא נותן לכתוב מתכונים */
const breakRecipes = (page: Page) =>
  page.evaluate(() => {
    const real = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'recipes') throw new DOMException('test', 'QuotaExceededError');
      return real.apply(this, args);
    };
  });

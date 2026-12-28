import type { Page } from '@playwright/test';
import { expect, go, sheetGone, test } from './app';
import { auditScreen } from './audit';
import { stored } from './phone';

/** שום דבר שהיא כתבה לא נעלם בלי מילה, טעות שנשמרה אפשר להחזיר, וטלפון חדש מקבל בדיוק את הספר שלה */

const SHAKSHUKA = '/recipe/seed-shakshuka';
const oil = (page: Page) => page.locator('.ing-text').first();
const strip = (page: Page) => page.getByRole('region', { name: 'שינויים שלא נשמרו' });
const says = (page: Page, text: string | RegExp) => expect(page.getByRole('status').filter({ hasText: text })).toBeVisible();
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const count = (page: Page) => page.locator('.ing-text');

type StoredRecipe = Record<string, unknown> & { id: string; title: string };
const bookOf = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<StoredRecipe[]>((resolve) => {
        const req = indexedDB.open('my-kitchen');
        req.onsuccess = () => {
          const all = req.result.transaction('recipes').objectStore('recipes').getAll();
          all.onsuccess = () => {
            req.result.close();
            resolve(all.result);
          };
        };
      }),
  );
const copyOf = (recipes: object[], unfinished?: object[]) => ({
  name: 'המטבח של אמא - עותק של הספר 25.12.2026.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ app: 'my-kitchen', version: 2, recipes, unfinished })),
});
async function pickCopy(page: Page, copy: ReturnType<typeof copyOf>) {
  await go(page, '/settings');
  await press(page, 'להחזיר מתוך עותק');
  await page.getByLabel('בחירת עותק').setInputFiles(copy);
}

/** מתקנת את המצרך הראשון, ויוצאת בלי לשמור */
async function startFixing(page: Page, text: string) {
  await go(page, SHAKSHUKA);
  await press(page, 'עריכה');
  await page.getByLabel('מצרך 1', { exact: true }).fill(text);
  await page.goBack();
}

/** מוחקת בטעות את כל המצרכים חוץ מאחד, ושומרת */
async function saveMistake(page: Page) {
  await go(page, SHAKSHUKA);
  await expect(oil(page)).toBeVisible();
  const before = await count(page).allTextContents();
  await press(page, 'עריכה');
  for (const _ of before.slice(1)) await page.getByRole('button', { name: /^להסיר: / }).first().click();
  await press(page, 'לשמור בספר');
  await expect(count(page)).toHaveCount(1);
  return before;
}

test.describe('תיקון שהתחילה ולא שמרה', () => {
  test('אחרי החזרה של הטלפון הדף אומר שהתיקון מחכה, ושומר אותו בלחיצה', async ({ app }) => {
    await startFixing(app, '9 כפות שמן זית');
    await expect(oil(app)).toHaveText('3 כפות שמן זית');
    await expect(strip(app)).toContainText('יש כאן שינויים שהתחלת, ועוד לא נשמרו');
    // גם אחרי שהאפליקציה נסגרה
    await app.reload();
    await strip(app).getByRole('button', { name: 'לשמור' }).click();
    await says(app, 'השינויים נשמרו');
    await expect(oil(app)).toHaveText('9 כפות שמן זית');
    await expect(strip(app)).toHaveCount(0);
    await press(app, 'להחזיר כמו שהיה');
    await expect(oil(app)).toHaveText('3 כפות שמן זית');
    await app.reload();
    await expect(oil(app)).toHaveText('3 כפות שמן זית');
    await expect(strip(app)).toHaveCount(0);
  });

  test('אפשר גם להמשיך לתקן, ומתכון בלי תיקון לא אומר כלום', async ({ app }) => {
    await go(app, '/recipe/seed-challah');
    await expect(app.getByRole('button', { name: 'מתחילים לבשל' })).toBeVisible();
    await expect(strip(app)).toHaveCount(0);
    await startFixing(app, '9 כפות שמן זית');
    await strip(app).getByRole('button', { name: 'להמשיך לערוך' }).click();
    await expect(app.getByLabel('מצרך 1', { exact: true })).toHaveValue('9 כפות שמן זית');
  });

  test('"לחזור למתכון כמו שהיה" לא זורק את התיקון: הוא חוזר מההודעה', async ({ app }) => {
    const first = app.getByLabel('מצרך 1', { exact: true });
    await startFixing(app, '9 כפות שמן זית');
    await press(app, 'עריכה');
    await press(app, 'לחזור למתכון כמו שהיה');
    await expect(first).toHaveValue('3 כפות שמן זית');
    await press(app, 'להחזיר');
    await expect(first).toHaveValue('9 כפות שמן זית');
    // התיקון חזר גם לטלפון, ולא רק למסך. רענון באמצע הכתיבה היה קוטע אותה
    await expect.poll(async () => (await stored<{ draft: { ingredients?: string[] } }>(app, 'drafts')).map((d) => d.draft.ingredients?.[0])).toEqual(['9 כפות שמן זית']);
    await app.reload();
    await expect(first).toHaveValue('9 כפות שמן זית');
  });

  test('גם "לא לשמור" ניתן להחזרה, אחרי שכבר יצאה מהטופס', async ({ app }) => {
    await go(app, SHAKSHUKA);
    await press(app, 'עריכה');
    await app.getByLabel('מצרך 1', { exact: true }).fill('9 כפות שמן זית');
    await press(app, 'חזרה');
    await press(app, 'לא לשמור');
    await expect(oil(app)).toHaveText('3 כפות שמן זית');
    await expect(strip(app)).toHaveCount(0);
    await press(app, 'להחזיר');
    await expect(app.getByLabel('מצרך 1', { exact: true })).toHaveValue('9 כפות שמן זית');
  });
});

test.describe('טעות שכבר נשמרה', () => {
  test('חוזרת מיד מההודעה, ואפשר להתחרט גם על זה', async ({ app }) => {
    const before = await saveMistake(app);
    await says(app, 'השינויים נשמרו');
    await press(app, 'להחזיר כמו שהיה');
    await expect(count(app)).toHaveText(before);
    await press(app, 'התחרטתי');
    await expect(count(app)).toHaveCount(1);
  });

  test('חוזרת גם אחרי ימים, מתחתית הדף של המתכון', async ({ app }) => {
    await go(app, SHAKSHUKA);
    await expect(app.getByRole('button', { name: 'להוציא מהספר' })).toBeVisible();
    await expect(app.getByRole('button', { name: 'להחזיר את מה שהיה כתוב קודם' })).toHaveCount(0);
    const before = await saveMistake(app);
    await app.reload();
    // לב לא נחשב שינוי, ולא דוחק את הגרסה הטובה
    await press(app, 'לאהובים');
    await press(app, 'להחזיר את מה שהיה כתוב קודם');
    const sheet = app.getByRole('dialog', { name: 'איך היה המתכון קודם' });
    await expect(sheet.getByRole('listitem')).toHaveCount(1);
    await expect(sheet).toContainText(`היו ${before.length} מצרכים, ועכשיו אחד.`);
    await sheet.getByRole('button', { name: /^להחזיר/ }).click();
    await says(app, 'הגרסה הקודמת חזרה לספר');
    await app.reload();
    await expect(count(app)).toHaveText(before);
    await expect(app.getByRole('button', { name: 'אהוב' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('עותק עם הגרסה הישנה מראה איזה מתכון שונה, ומחזיר אותו רק אם היא בוחרת', async ({ app }) => {
    const copy = copyOf(await bookOf(app));
    const before = await saveMistake(app);
    await pickCopy(app, copy);
    const sheet = app.getByRole('dialog');
    await expect(sheet).toContainText('מתכון אחד השתנה מאז');
    await expect(sheet).not.toContainText('אין מה להחזיר');
    await expect(sheet.getByRole('listitem')).toHaveCount(1);
    await expect(sheet.getByRole('listitem')).toContainText(`היו ${before.length} מצרכים, ועכשיו אחד.`);
    await expect(sheet.getByRole('button', { name: 'להחזיר לספר' })).toHaveCount(0);

    await sheet.getByRole('button', { name: /^להחזיר את שקשוקה/ }).click();
    await says(app, 'הגרסה הקודמת חזרה לספר');
    await expect(sheet).toContainText('אין מה להחזיר');
    await sheet.getByRole('button', { name: 'סגירה' }).click();
    await sheetGone(app);
    await go(app, SHAKSHUKA);
    await expect(count(app)).toHaveText(before);
  });
});

test('גרסה קודמת חזרה בזמן ששינויים מחכים: לא שומרים מעליה בלי לראות', async ({ app }) => {
  const before = await saveMistake(app);
  await startFixing(app, '9 כפות שמן זית');
  await expect(strip(app).getByRole('button', { name: 'לשמור' })).toBeVisible();
  await press(app, 'להחזיר את מה שהיה כתוב קודם');
  await app.getByRole('dialog').getByRole('button', { name: /^להחזיר/ }).click();
  await expect(count(app)).toHaveText(before);
  await expect(strip(app).getByRole('button', { name: 'לשמור' })).toHaveCount(0);
  await expect(strip(app).getByRole('button', { name: 'להמשיך לערוך' })).toBeVisible();
});

test('ההודעה על השמירה לא חוסמת את הקישור לגרסה הקודמת', async ({ app }) => {
  await app.setViewportSize({ width: 320, height: 640 });
  await app.evaluate(() => localStorage.setItem('mk:textSize', 'xlarge'));
  await app.reload();
  await saveMistake(app);
  await expect(app.locator('.toast.show')).toBeVisible();
  await app.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await app.getByRole('button', { name: 'להחזיר את מה שהיה כתוב קודם' }).click({ timeout: 3000 });
  await expect(app.getByRole('dialog', { name: 'איך היה המתכון קודם' })).toBeVisible();
});

test.describe('טלפון חדש', () => {
  const NOW = Date.UTC(2026, 11, 20);

  test('משפט אחד על כל הספר, ואחריו הספר זהה לעותק: בלי מה שהוציאה, ועם הלבבות והבישולים', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await expect(page.getByRole('button', { name: /כבר יש לי ספר/ })).toBeVisible();
    const [removed, hearted, cooked, ...rest] = (await bookOf(page)).map((r) => ({ ...r, createdAt: 1000 }));
    const mine = { ...rest[0], id: 'mine', title: 'הקציצות של פרח', createdAt: NOW, updatedAt: NOW };
    const recipes = [{ ...hearted, favorite: true }, { ...cooked, cookedCount: 3, lastCooked: NOW }, ...rest, mine];
    await page.getByRole('button', { name: /כבר יש לי ספר/ }).click();
    await page.getByLabel('בחירת עותק').setInputFiles(copyOf(recipes));
    const sheet = page.getByRole('dialog');
    await expect(sheet).toContainText(`בעותק יש ${recipes.length} מתכונים, וכולם יהיו בספר`);
    await expect(sheet).toContainText('הקציצות של פרח');
    await expect(sheet.getByRole('listitem')).toHaveCount(1);
    await press(page, 'להחזיר לספר');
    await says(page, 'המתכונים שלך חזרו לספר');
    // עלי הכותרת עברו על שמות המתכונים בדיוק כשהיא בודקת אם הכול חזר
    await expect(page.locator('.celebrate-canvas')).toHaveCount(0);

    const book = await bookOf(page);
    expect(book.map((r) => r.id).sort()).toEqual(recipes.map((r) => r.id).sort());
    expect(book.map((r) => r.id)).not.toContain(removed.id);
    expect(book.find((r) => r.id === hearted.id)).toMatchObject({ favorite: true });
    expect(book.find((r) => r.id === cooked.id)).toMatchObject({ cookedCount: 3, lastCooked: NOW });
  });

  test('מתכון שעוד לא סיימה ותיקון שהתחילה עוברים בעותק וחוזרים באמצע', async ({ app, browser, baseURL }) => {
    await go(app, '/new/cake');
    await app.getByLabel('איך קוראים למתכון?').fill('עוגה באמצע');
    await app.getByRole('button', { name: 'חזרה' }).click();
    await says(app, 'מה שכתבת מחכה לך'); // קודם נשמר, ורק אז הדף מתחלף
    await startFixing(app, '9 כפות שמן זית');
    await expect(strip(app)).toBeVisible();
    await go(app, '/settings');
    const downloading = app.waitForEvent('download');
    await press(app, 'לשלוח עותק');
    const path = await (await downloading).path();

    const phone = await (await browser.newContext({ locale: 'he-IL', serviceWorkers: 'block' })).newPage();
    await phone.goto(baseURL!);
    await phone.getByRole('button', { name: /כבר יש לי ספר/ }).click();
    await phone.getByLabel('בחירת עותק').setInputFiles(path);
    await expect(phone.getByRole('dialog')).toContainText('יחזור גם מה שהתחלת ועוד לא סיימת');
    await expect(phone.getByRole('dialog')).toContainText('עוגה באמצע');
    await press(phone, 'להחזיר לספר');
    await says(phone, 'המתכונים שלך חזרו לספר');
    await sheetGone(phone);
    await go(phone, SHAKSHUKA);
    await expect(strip(phone)).toBeVisible();
    await go(phone, '/add');
    await phone.getByRole('button', { name: /להמשיך לכתוב\s*עוגה באמצע/ }).click();
    await expect(phone.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגה באמצע');
    await phone.context().close();
  });

  test('ספר שכבר נגעה בו: גם כשכל המתכונים בו, הלבבות מהעותק חוזרים', async ({ app }) => {
    const recipes = await bookOf(app);
    await go(app, SHAKSHUKA);
    await press(app, 'לאהובים');
    await expect(app.getByRole('button', { name: 'אהוב' })).toHaveAttribute('aria-pressed', 'true');
    await pickCopy(app, copyOf(recipes.map((r) => (r.id === 'seed-challah' ? { ...r, favorite: true, cookedCount: 2, lastCooked: 5 } : r))));
    await expect(app.getByRole('dialog')).toContainText('יחזרו הלבבות, וכמה פעמים בישלת');
    await press(app, 'להחזיר לספר');
    await says(app, 'מה שהיה חסר חזר לספר');
    await sheetGone(app);
    await go(app, '/category/favorites');
    for (const title of ['חלה מתוקה', 'שקשוקה']) await expect(app.locator('.recipe-card', { hasText: title })).toHaveCount(1);
  });
});

test('עותק שרק ירד לטלפון לא נחשב נשלח, עד שהיא אומרת ששלחה אותו', async ({ app }) => {
  await go(app, '/settings');
  await press(app, 'לשלוח עותק');
  await says(app, 'למקום שנקרא הורדות');
  // כל עוד לא נשלח, לא כתוב שיש עותק
  await expect(app.getByText('עותק אחרון')).toHaveCount(0);
  // ההסבר מחכה לה גם כשהיא חוזרת מוואטסאפ
  await app.reload();
  await says(app, 'למקום שנקרא הורדות');
  await press(app, 'כבר שלחתי אותו');
  await expect(app.getByText('עותק אחרון: היום')).toBeVisible();
  await expect(app.getByText('למקום שנקרא הורדות')).toHaveCount(0);
});

test('הטלפון מבטיח רק מה שנכון', async ({ app }) => {
  await go(app, SHAKSHUKA);
  await press(app, 'להוציא מהספר');
  await expect(app.getByRole('dialog')).toContainText('אפשר להחזיר אותו במשך חודשיים');
  await press(app, 'כן, להוציא');
  await says(app, 'המתכון יצא מהספר');
  await sheetGone(app);
  await go(app, '/settings');
  await expect(app.getByText('הם מחכים כאן חודשיים')).toBeVisible();
  await expect(app.getByText('שמורים בו טוב יותר')).toHaveCount(0);
});

for (const { width, size, scheme } of [
  { width: 320, size: 'xlarge', scheme: 'light' },
  { width: 390, size: 'normal', scheme: 'dark' },
] as const)
  test(`כל מה שחדש כאן קריא ונוח ללחיצה: ${width}, ${size}, ${scheme}`, async ({ app }) => {
    test.setTimeout(40_000);
    const copy = copyOf(await bookOf(app), [{ id: 'cake', draft: { title: 'עוגה באמצע' }, updatedAt: 5 }]);
    await app.setViewportSize({ width, height: 700 });
    await app.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.evaluate((s) => localStorage.setItem('mk:textSize', s), size);
    await app.reload();
    await saveMistake(app);
    await startFixing(app, '9 כפות שמן זית');
    await expect(strip(app)).toBeVisible(); // רק עכשיו התיקון בטוח כתוב בטלפון
    await app.reload(); // בלי ההודעה של השמירה, שמכסה לכמה שניות את סוף הדף
    await expect(strip(app)).toBeVisible();
    expect.soft(await auditScreen(app), 'תיקון שמחכה').toEqual([]);
    await press(app, 'להחזיר את מה שהיה כתוב קודם');
    expect.soft(await auditScreen(app), 'גרסאות קודמות').toEqual([]);
    await press(app, 'סגירה');
    await sheetGone(app);
    await go(app, '/settings');
    await press(app, 'לשלוח עותק');
    await expect(app.getByText('כבר שלחתי אותו')).toBeVisible();
    expect.soft(await auditScreen(app), 'עותק שירד לטלפון').toEqual([]);
    await pickCopy(app, copy);
    await expect(app.getByText('מתכון אחד השתנה מאז')).toBeVisible();
    expect.soft(await auditScreen(app), 'גרסה ישנה בעותק').toEqual([]);
  });

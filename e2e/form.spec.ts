import { expect, go, test } from './app';
import { draftSaved } from './phone';

test('כותבים מתכון חדש: שם, מצרכים ושלבים, והוא נשמר בספר', async ({ app }) => {
  await go(app, '/add');
  await app.getByRole('button', { name: /לכתוב מתכון/ }).click();
  await app.getByLabel('איך קוראים למתכון?').fill('עוגיות של שבת');
  // "הבא" במקלדת עובר למצרכים, ולא יורד שורה בתוך השם
  await app.keyboard.press('Enter');
  await expect(app.getByLabel('מצרך 1', { exact: true })).toBeFocused();
  // Enter פותח שורה חדשה ומעביר אליה
  await app.getByLabel('מצרך 1', { exact: true }).fill('2 כוסות קמח');
  await app.keyboard.press('Enter');
  await app.keyboard.type('חצי כוס סוכר');
  await app.getByLabel('שלב 1', { exact: true }).fill('מערבבים');
  await app.getByRole('button', { name: 'עוד שלב' }).click();
  await app.keyboard.type('אופים 12 דקות');
  await app.getByRole('group', { name: 'סוג המתכון' }).getByRole('button', { name: 'קינוחים' }).click();
  await app.getByRole('button', { name: 'לשמור בספר' }).click();

  await expect(app.getByRole('heading', { level: 1 })).toHaveText('עוגיות של שבת');
  await app.reload();
  await expect(app.locator('.ing-text')).toHaveText(['2 כוסות קמח', 'חצי כוס סוכר']);
  await expect(app.locator('.steps li')).toHaveCount(2);
  await go(app, '/category/desserts');
  await expect(app.getByText('עוגיות של שבת')).toBeVisible();
});

test('הדבקה של רשימה שלמה מתפצלת לשורות', async ({ app }) => {
  await go(app, '/new/paste-test');
  await app.getByLabel('מצרך 1', { exact: true }).fill('• 3 ביצים\n• כוס סוכר\n• 2 כוסות קמח');
  await expect(app.getByLabel('מצרך 1', { exact: true })).toHaveValue('3 ביצים');
  await expect(app.getByLabel('מצרך 3', { exact: true })).toHaveValue('2 כוסות קמח');
});

test('בלי שם לא שומרים, ומסבירים מה חסר', async ({ app }) => {
  await go(app, '/new/no-name');
  await app.getByLabel('מצרך 1', { exact: true }).fill('מלח');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('alert')).toHaveText('רק חסר שם למתכון');
  await expect(app.getByLabel('איך קוראים למתכון?')).toBeFocused();
});

test('יציאה באמצע כתיבה לא מאבדת כלום', async ({ app }) => {
  await go(app, '/new/unfinished');
  await app.getByLabel('איך קוראים למתכון?').fill('מרק של אמצע הלילה');
  await app.getByLabel('מצרך 1', { exact: true }).fill('בצל');
  await app.getByRole('button', { name: 'חזרה' }).click();
  // היציאה לבדה שמרה. רענון לפני שהכתיבה הגיעה לדיסק היה קוטע אותה
  await draftSaved(app, 'מרק של אמצע הלילה');
  await app.reload();
  await go(app, '/add');
  await app.getByRole('button', { name: /מרק של אמצע הלילה/ }).first().click();
  await expect(app.getByLabel('מצרך 1', { exact: true })).toHaveValue('בצל');
});

test('סגירה של האפליקציה באמצע כתיבה לא מאבדת כלום', async ({ app }) => {
  await go(app, '/new/closed');
  await app.getByLabel('איך קוראים למתכון?').fill('עוגה שלא נגמרה');
  await draftSaved(app, 'עוגה שלא נגמרה');
  await app.reload();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגה שלא נגמרה');
});

test('עריכה: אפשר לא לשמור, והמתכון נשאר כמו שהיה', async ({ app }) => {
  await go(app, '/recipe/seed-challah');
  await app.getByRole('button', { name: 'עריכה' }).click();
  await app.getByLabel('איך קוראים למתכון?').fill('משהו אחר');
  await app.getByRole('button', { name: 'חזרה' }).click();
  await app.getByRole('dialog').getByRole('button', { name: 'לא לשמור' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('חלה מתוקה לשבת');
  await app.getByRole('button', { name: 'עריכה' }).click();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('חלה מתוקה לשבת');
});

test('עריכה שנקטעה ממשיכה מאותו מקום, ואפשר גם לוותר עליה', async ({ app }) => {
  await go(app, '/recipe/seed-challah/edit');
  await app.getByLabel('איך קוראים למתכון?').fill('חלה של סבתא');
  await draftSaved(app, 'חלה של סבתא');
  await app.reload();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('חלה של סבתא');
  await app.getByRole('button', { name: 'לחזור למתכון כמו שהיה' }).click();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('חלה מתוקה לשבת');
});

test('תמונה שמוסיפים נשמרת עם המתכון', async ({ app }) => {
  await go(app, '/recipe/seed-rice/edit');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await app.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await expect(app.getByRole('button', { name: 'להחליף תמונה' })).toBeVisible();
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.locator('img.recipe-hero')).toBeVisible();
  await app.reload();
  await expect(app.locator('img.recipe-hero')).toHaveAttribute('src', /^data:image\/jpeg/);
  // בראש המתכון רואים רק פס מהתמונה. אם זה דף מהמחברת, צריך לראות את כולו
  await app.getByRole('button', { name: 'לראות את כל התמונה' }).click();
  const whole = app.getByRole('dialog').getByRole('img');
  await expect(whole).toBeVisible();
  const before = (await whole.boundingBox())!.width;
  await app.getByRole('button', { name: 'להגדיל' }).click();
  await expect.poll(async () => (await whole.boundingBox())!.width).toBeGreaterThan(before * 2);
  await app.goBack();
  await expect(app.getByRole('dialog')).toHaveCount(0);
});

test('כותרת בין המצרכים: כותבים רק את המילה, והנקודתיים נוספות לבד', async ({ app }) => {
  await go(app, '/recipe/seed-rice/edit');
  await app.getByRole('button', { name: /^להוסיף כותרת/ }).click();
  await expect(app.getByLabel('כותרת', { exact: true })).toBeFocused();
  await app.keyboard.type('לרוטב');
  await app.keyboard.press('Enter');
  await app.keyboard.type('2 כפות טחינה');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.locator('.recipe-needs')).toContainText('לרוטב');
  await expect(app.locator('.recipe-needs')).toContainText('2 כפות טחינה');
  await expect(app.locator('.recipe-needs .ing').filter({ hasText: 'לרוטב' })).toHaveCount(0);
});

test('שורה שיצאה בטעות חוזרת למקום שלה', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/edit');
  const second = app.getByLabel('מצרך 2', { exact: true });
  const text = await second.inputValue();
  await app.getByRole('button', { name: `להסיר: ${text}` }).click();
  await expect(second).not.toHaveValue(text);
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(second).toHaveValue(text);
});

test('כפתורי הסדר מופיעים רק כשמבקשים אותם', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/edit');
  const second = app.getByLabel('שלב 2', { exact: true });
  const text = await second.inputValue();
  await second.click();
  await expect(app.getByRole('button', { name: 'למעלה' })).toHaveCount(0);
  await app.getByRole('button', { name: 'לשנות את הסדר' }).last().click();
  await app.getByRole('button', { name: 'למעלה' }).nth(1).click();
  await expect(app.getByLabel('שלב 1', { exact: true })).toHaveValue(text);
  await app.getByRole('button', { name: 'סיימתי לסדר' }).click();
  await expect(app.getByRole('button', { name: 'למעלה' })).toHaveCount(0);
});

test('שם ארוך נראה כולו גם באותיות הכי גדולות', async ({ app }) => {
  await app.setViewportSize({ width: 320, height: 700 });
  await app.evaluate(() => localStorage.setItem('mk:textSize', 'xlarge'));
  await app.reload();
  await go(app, '/new/long-name');
  const name = app.getByLabel('איך קוראים למתכון?');
  await name.fill('עוגת השוקולד עם הדובדבנים של דודה שרה לימי הולדת');
  expect(await name.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test('הערה ארוכה נראית כולה בזמן שכותבים, גם כשהטלפון מסתובב', async ({ app }) => {
  const long = Array.from({ length: 12 }, (_, i) => `טיפ מספר ${i + 1}`).join('\n');
  const isWhole = (el: Element) => el.clientHeight > 100 && el.scrollHeight <= el.clientHeight + 1;
  await go(app, '/new/long-note');
  await app.getByLabel('איך קוראים למתכון?').fill('עוגה עם הרבה טיפים');
  await app.getByText('עוד פרטים').click();
  const notes = app.getByLabel('ההערות שלי');
  await notes.fill(long);
  expect(await notes.evaluate(isWhole)).toBe(true);
  // הטלפון מסתובב לשורות צרות יותר, והטקסט תופס יותר גובה
  await notes.fill(`${long}\n${'מילה '.repeat(80)}`);
  await app.setViewportSize({ width: 320, height: 640 });
  await expect.poll(() => notes.evaluate(isWhole)).toBe(true);

  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await app.getByRole('button', { name: 'לשנות את ההערה' }).click();
  expect(await app.getByRole('textbox', { name: 'ההערות שלי' }).evaluate(isWhole)).toBe(true);
});

test('מתכון שהיא כותבת נכנס לסוג הנכון גם בלי לבחור, והבחירה שלה קובעת', async ({ app }) => {
  await go(app, '/new/apple-cake');
  const kinds = app.getByRole('group', { name: 'סוג המתכון' });
  await app.getByLabel('איך קוראים למתכון?').fill('עוגת תפוחים של רותי');
  await expect(kinds.locator('[aria-pressed="true"]')).toHaveText(['קינוחים']);
  await kinds.getByRole('button', { name: 'חגים' }).click();
  await kinds.getByRole('button', { name: 'קינוחים' }).click();
  await expect(kinds.locator('[aria-pressed="true"]')).toHaveText(['חגים']);
  await kinds.getByRole('button', { name: 'חגים' }).click();
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('heading', { name: 'עוגת תפוחים של רותי' })).toBeVisible();
  await go(app, '/category/desserts');
  await expect(app.getByText('עוגת תפוחים של רותי')).toBeVisible();
});

test('"1½ כוסות" כתוב נכון גם בתוך השדה, אפשר למחוק את החצי, והסימן הנסתר לא נשמר', async ({ app }) => {
  await go(app, '/new/half');
  await app.getByLabel('איך קוראים למתכון?').fill('עוגת חצאים');
  const field = app.getByLabel('מצרך 1', { exact: true });
  await field.fill('1½ כוסות סוכר');
  const clean = async () => (await field.inputValue()).replaceAll('\u200e', '');
  await expect(field).toHaveValue('1\u200e½\u200e כוסות סוכר');
  // הסמן אחרי החצי: מחיקה אחת מורידה אותו, והסמן נשאר במקום
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(4, 4));
  await app.keyboard.press('Backspace');
  expect(await clean()).toBe('1 כוסות סוכר');
  await app.keyboard.type('¾');
  expect(await clean()).toBe('1¾ כוסות סוכר');
  await app.keyboard.type(' גדושות');
  expect(await clean()).toBe('1¾ גדושות כוסות סוכר');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'עוגת חצאים' })).toBeVisible();
  const saved = await app.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const req = indexedDB.open('my-kitchen');
        req.onsuccess = () => {
          const all = req.result.transaction('recipes').objectStore('recipes').getAll();
          all.onsuccess = () => {
            req.result.close();
            resolve(JSON.stringify(all.result));
          };
        };
      }),
  );
  expect(saved).toContain('1¾ גדושות כוסות סוכר');
  expect(saved).not.toContain('\u200e');
});

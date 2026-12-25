import { expect, go, sheetGone, test } from './app';

test('כל ארבע הלשוניות נפתחות בלחיצה אחת', async ({ app }) => {
  const tabs = app.getByRole('navigation', { name: 'ניווט ראשי' });
  for (const [tab, title] of [
    ['מה לבשל?', 'מה לבשל?'],
    ['הוספה', 'מתכון חדש'],
    ['קניות', 'קניות'],
    ['מתכונים', 'פרח'],
  ]) {
    await tabs.getByRole('button', { name: tab }).click();
    await expect(app.getByRole('heading', { level: 1 })).toContainText(title);
  }
});

test('מתכון נפתח מהרשימה, וחזרה מחזירה לאותו מקום ברשימה', async ({ app }) => {
  const last = app.locator('.recipe-card').last();
  await last.scrollIntoViewIfNeeded();
  const title = await last.locator('.card-title').innerText();
  const before = await app.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(100);
  await last.getByRole('button').first().click();
  await expect(app.getByRole('heading', { level: 1 }).first()).toContainText(title);
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect.poll(() => app.evaluate(() => window.scrollY)).toBeCloseTo(before, -1);
});

test('חיפוש לפי מצרך מוצא מתכון, וניקוי מחזיר את הרשימה', async ({ app }) => {
  await app.getByRole('searchbox').fill('עגבניות');
  await expect(app.getByRole('status').filter({ hasText: 'מצאתי' })).toBeVisible();
  expect(await app.locator('.recipe-card').count()).toBeGreaterThan(0);
  await app.getByRole('button', { name: 'לנקות' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('חזרה של הטלפון סוגרת את החלון הפתוח, ולא מוציאה מהמסך', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'לקניות' }).click();
  await expect(app.getByRole('dialog')).toBeVisible();
  await app.goBack();
  await expect(app.getByRole('dialog')).toBeHidden();
  await expect(app).toHaveURL(/#\/recipe\/seed-shakshuka$/);
  // וחזרה נוספת כבר יוצאת מהמתכון
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('חלון שנסגר בכפתור לא משאיר אחריו חזרה מיותרת', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  for (const name of ['לקניות', 'לשלוח']) {
    await app.getByRole('button', { name, exact: true }).click();
    await app.getByRole('dialog').getByRole('button', { name: 'סגירה' }).click();
    await sheetGone(app);
  }
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('מעבר למסך אחר מתוך חלון, וחזרה ממנו', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  await app.getByRole('button', { name: /^טיימר ל/ }).first().click();
  await go(app, '/shopping');
  await app.getByRole('region', { name: 'טיימרים' }).getByRole('button').click();
  await app.getByRole('button', { name: 'לחזור לבישול' }).click();
  await expect(app.locator('.cook-text')).toBeVisible();
  await expect(app.getByRole('dialog')).toBeHidden();
  await app.goBack();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('קניות');
  // הוצאה מהספר מתוך חלון חוזרת לספר, וחזרה משם לא פותחת מתכון שכבר איננו
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'להוציא מהספר' }).click();
  await app.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(app).toHaveURL(/#\/$/);
  await app.goBack();
  await expect(app).toHaveURL(/#\/shopping$/);
});

test('רענון של הדף כשחלון פתוח', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'לקניות' }).click();
  await expect(app.getByRole('dialog')).toBeVisible();
  await app.reload();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('שקשוקה');
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('חזרה של הטלפון מלשונית מגיעה לספר, ולא יוצאת מהאפליקציה', async ({ app }) => {
  const tabs = app.getByRole('navigation', { name: 'ניווט ראשי' });
  const book = app.getByRole('heading', { name: 'כל המתכונים' });
  const stations = await app.evaluate(() => history.length);
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await tabs.getByRole('button', { name: 'מה לבשל?' }).click();
  await expect(app).toHaveURL(/#\/what$/);
  await app.goBack();
  await expect(book).toBeVisible();
  // ומי שחוזרת לספר בלשונית לא משאירה אחריה חזרות מיותרות
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await tabs.getByRole('button', { name: 'מתכונים' }).click();
  await expect(book).toBeVisible();
  await expect.poll(() => app.evaluate(() => (history.state as { d?: number } | null)?.d ?? 0)).toBe(0);
  expect(await app.evaluate(() => history.length)).toBeLessThanOrEqual(stations + 1);
});

test('חזרה של הטלפון סוגרת קודם את החיפוש. ממתכון חוזרים אל התוצאות', async ({ app }) => {
  const search = app.getByRole('searchbox');
  await search.fill('שקשוקה');
  await app.locator('.recipe-card').first().getByRole('button').first().click();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('שקשוקה');
  await app.goBack();
  await expect(search).toHaveValue('שקשוקה');
  await expect(app.locator('.recipe-card').first()).toBeVisible();
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(search).toHaveValue('');
});

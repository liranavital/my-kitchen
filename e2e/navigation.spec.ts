import { expect, test } from './app';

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
  await app.getByRole('button', { name: 'למחוק' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

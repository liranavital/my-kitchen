import { expect, go, test } from './app';

test('הספר מרגיש שלה: המתכון שהיא כתבה ראשון, ולמתכונים שהגיעו עם האפליקציה אין לב', async ({ app }) => {
  await expect(app.locator('.recipe-card').first()).toBeVisible();
  await expect(app.locator('.recipe-card [aria-pressed=true]')).toHaveCount(0);
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'לאהובים' }).click();
  await go(app, '/add');
  await app.getByRole('button', { name: /לכתוב מתכון/ }).click();
  await app.getByLabel('איך קוראים למתכון?').fill('הקציצות של אמא');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'הקציצות של אמא' })).toBeVisible();
  await go(app, '/');
  await expect(app.locator('.recipe-card').first()).toContainText('הקציצות של אמא');
});

test('מתכון שהתחילה לכתוב מחכה לה במסך הבית', async ({ app }) => {
  await go(app, '/add');
  await app.getByRole('button', { name: /לכתוב מתכון/ }).click();
  await app.getByLabel('איך קוראים למתכון?').fill('עוגה של דודה שרה');
  await app.waitForTimeout(700);
  await app.goto('/');
  await app.getByRole('button', { name: /התחלת לכתוב.*עוגה של דודה שרה/ }).click();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגה של דודה שרה');
});

test('בזמן חיפוש התוצאות עולות לראש המסך, והכותרת חוזרת כשמוחקים', async ({ app }) => {
  const box = app.getByRole('searchbox');
  await box.click();
  await app.keyboard.type('שקשוקה');
  await expect(box).toBeFocused();
  await expect(app.locator('.recipe-card').first()).toBeInViewport({ ratio: 0.9 });
  expect((await box.boundingBox())!.y).toBeLessThan(60);
  await app.getByRole('button', { name: 'למחוק' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toBeVisible();
});

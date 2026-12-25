import { expect, go, test } from './app';
import { draftSaved } from './phone';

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
  await draftSaved(app, 'עוגה של דודה שרה');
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
  await app.getByRole('button', { name: 'לנקות' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toBeVisible();
});

test('כשיש מה לאבד הבית מזכיר לשלוח עותק, ו"לא עכשיו" משתיק', async ({ app }) => {
  const reminder = app.getByText('כדאי לשלוח עותק');
  await expect(reminder).toHaveCount(0);
  for (let i = 1; i <= 5; i++) {
    await go(app, `/new/mine-${i}`);
    await app.getByLabel('איך קוראים למתכון?').fill(`מתכון שלי ${i}`);
    await app.getByRole('button', { name: 'לשמור בספר' }).click();
    await expect(app.getByRole('heading', { level: 1, name: `מתכון שלי ${i}` })).toBeVisible();
  }
  await go(app, '/');
  await expect(reminder).toContainText('5 מתכונים שלך');
  await app.getByRole('button', { name: 'לשלוח עותק' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('הגדרות');
  await go(app, '/');
  await app.getByRole('button', { name: 'לא עכשיו' }).click();
  await expect(reminder).toHaveCount(0);
  await app.reload();
  await expect(app.locator('.recipe-card').first()).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

test('בדף של סוג מתכון יש גם רעיונות שעוד לא בספר, ובשתי לחיצות הם בטופס', async ({ app }) => {
  await go(app, '/category/soups');
  const ideas = app.locator('section', { has: app.getByRole('heading', { name: 'רעיונות שעוד לא בספר' }) });
  await expect(ideas.locator('.row-card')).toHaveCount(3);
  const name = await ideas.locator('.row-card strong').first().innerText();
  await ideas.locator('.row-open').first().click();
  await app.getByRole('button', { name: 'להמשיך עם המתכון הזה' }).click();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue(name);
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('heading', { level: 1, name })).toBeVisible();
  await go(app, '/category/soups');
  await expect(app.locator('.recipe-card', { hasText: name })).toBeVisible();
  await expect(ideas.locator('.row-card', { hasText: name })).toHaveCount(0);

  await go(app, '/category/favorites');
  await expect(app.getByText('לוחצים על הלב')).toBeVisible();
  await expect(ideas).toHaveCount(0);
});

test('"מתכונים" מחזיר לספר כולו, גם אם נשאר חיפוש ישן', async ({ app }) => {
  const tabs = app.getByRole('navigation', { name: 'ניווט ראשי' });
  await app.getByRole('searchbox').fill('עגבניות');
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeHidden();
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await tabs.getByRole('button', { name: 'מתכונים' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(app.getByRole('searchbox')).toHaveValue('');
  // וגם כשכבר עומדים בספר
  await app.getByRole('searchbox').fill('עגבניות');
  await tabs.getByRole('button', { name: 'מתכונים' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

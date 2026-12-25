import { expect, go, test } from './app';

test('הצעות להיום: שלוש, ואפשר לבקש אחרות', async ({ app }) => {
  await go(app, '/what');
  const rows = app.locator('.row-card strong');
  await expect(rows).toHaveCount(3);
  const first = await rows.allTextContents();
  await app.getByRole('button', { name: 'רעיונות אחרים' }).click();
  await expect(rows.first()).not.toHaveText(first[0]);
  // נכנסים למתכון וחוזרים: אותן הצעות
  const second = await rows.allTextContents();
  await rows.first().click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText(second[0]);
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(rows).toHaveText(second);
});

test('מסמנים מה יש בבית, ומקבלים מה אפשר לבשל ומה חסר', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  for (const name of ['ביצים', 'בצל', 'שום', 'עגבניות']) await app.getByRole('button', { name, exact: true }).click();
  const shakshuka = app.locator('.row-card', { hasText: 'שקשוקה' });
  await expect(shakshuka).toContainText('חסר:');
  await expect(shakshuka).toContainText('רסק עגבניות');

  await shakshuka.getByRole('button', { name: /להוסיף לקניות/ }).click();
  await app.getByRole('button', { name: 'לרשימה' }).click();
  await expect(app.getByRole('main')).toContainText('רסק עגבניות');
  await expect(app.getByRole('main')).not.toContainText('ביצים');

  // מה שסומן נשאר גם בפעם הבאה
  await app.reload();
  await go(app, '/what');
  await expect(app.getByRole('button', { name: 'ביצים', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('כל המצרכים של הספר, עם חיפוש', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  await app.getByRole('button', { name: 'עוד מצרכים' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה יש בבית?' });
  await sheet.getByRole('searchbox').fill('שמרים');
  await sheet.getByRole('button', { name: 'שמרים' }).click();
  await sheet.getByRole('button', { name: /להראות/ }).click();
  await expect(sheet).toBeHidden();
  await expect(app.locator('.row-card', { hasText: 'חלה' })).toBeVisible();
});

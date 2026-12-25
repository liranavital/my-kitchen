import { expect, go, test } from './app';

const SHAKSHUKA = '/recipe/seed-shakshuka';

test('שינוי מספר המנות מחשב את הכמויות מחדש', async ({ app }) => {
  await go(app, SHAKSHUKA);
  const oil = app.locator('.ing-text').first();
  await expect(oil).toHaveText('3 כפות שמן זית');
  await app.getByRole('button', { name: 'כפול' }).click();
  await expect(oil).toHaveText('6 כפות שמן זית');
  await app.getByRole('button', { name: 'פחות מנות' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'מנות' })).toHaveText('7 מנות');
  await app.getByRole('button', { name: 'כמו במתכון' }).click();
  await expect(oil).toHaveText('3 כפות שמן זית');
});

test('הערה אישית נשמרת, גם כשיוצאים מהמסך באמצע הכתיבה', async ({ app }) => {
  await go(app, SHAKSHUKA);
  await app.getByRole('button', { name: 'לשנות את ההערה' }).click();
  await app.getByRole('textbox', { name: 'ההערות שלי' }).fill('בפעם הבאה בלי סוכר');
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(app.getByRole('searchbox')).toBeVisible();
  await app.reload();
  await go(app, SHAKSHUKA);
  await expect(app.getByText('בפעם הבאה בלי סוכר')).toBeVisible();
});

test('המצרכים עוברים לקניות, בלי מה שכבר יש בבית', async ({ app }) => {
  await go(app, SHAKSHUKA);
  await app.getByRole('button', { name: 'לקניות' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה צריך לקנות?' });
  await sheet.getByText('שמן זית').click();
  await sheet.getByRole('button', { name: /להוסיף לרשימה/ }).click();
  await expect(sheet).toBeHidden();
  await app.getByRole('button', { name: 'לרשימה' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('קניות');
  await expect(app.getByRole('main')).toContainText('כמון');
  await expect(app.getByRole('main')).not.toContainText('שמן זית');
});

test('לב מוסיף לאהובים ומוריד', async ({ app }) => {
  await go(app, '/recipe/seed-challah');
  await app.getByRole('button', { name: 'לאהובים' }).click();
  await expect(app.getByRole('button', { name: 'אהוב' })).toHaveAttribute('aria-pressed', 'true');
  await go(app, '/category/favorites');
  await expect(app.getByText('חלה מתוקה לשבת')).toBeVisible();
});

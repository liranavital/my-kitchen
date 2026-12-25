import { expect, go, test } from './app';

test('מוסיפים, מסמנים, מורידים, ואפשר להחזיר', async ({ app }) => {
  await go(app, '/shopping');
  const input = app.getByLabel('מה להוסיף לרשימה?');
  for (const item of ['חלב', '2 עגבניות', '3 עגבניות']) {
    await input.fill(item);
    await input.press('Enter');
  }
  // אותו מצרך פעמיים מתאחד
  await expect(app.getByText('5 עגבניות')).toBeVisible();
  await expect(app.getByText('נשארו 2 דברים לקנות')).toBeVisible();

  await app.getByText('חלב', { exact: true }).click();
  await expect(app.getByText('נשאר דבר אחד לקנות')).toBeVisible();
  await app.reload();
  await expect(app.getByRole('checkbox', { name: 'חלב' })).toBeChecked();

  await app.getByRole('button', { name: 'להוריד את מה שקניתי' }).click();
  await expect(app.getByRole('checkbox', { name: 'חלב' })).toHaveCount(0);
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(app.getByRole('checkbox', { name: 'חלב' })).toBeChecked();

  await app.getByRole('button', { name: 'לנקות את כל הרשימה' }).click();
  await expect(app.getByText('הרשימה ריקה.')).toBeVisible();
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(app.getByRole('checkbox')).toHaveCount(2);
});

test('הרשימה נשלחת בוואטסאפ, בלי מה שכבר נקנה', async ({ app }) => {
  await go(app, '/shopping');
  const input = app.getByLabel('מה להוסיף לרשימה?');
  await input.fill('חלב');
  await input.press('Enter');
  await input.fill('לחם');
  await input.press('Enter');
  await app.getByText('לחם', { exact: true }).click();
  const href = await app.getByRole('link', { name: 'לשלוח את הרשימה' }).getAttribute('href');
  const text = decodeURIComponent(href!);
  expect(text).toContain('חלב');
  expect(text).not.toContain('לחם');
});

import type { Page } from '@playwright/test';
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

test('אחרי "להראות מתכונים" רואים מתכונים, וכמה שהובטח', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  await app.getByRole('button', { name: 'עוד מצרכים' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה יש בבית?' });
  for (const name of ['ביצים', 'בצל', 'לימון', 'שום']) await sheet.getByRole('button', { name, exact: true }).click();
  const show = sheet.getByRole('button', { name: /להראות/ });
  const promised = Number((await show.innerText()).match(/\d+/)![0]);
  await show.click();
  await expect(sheet).toBeHidden();
  // ההבטחה היא על הספר. הרעיונות שמתחת הם תוספת
  const rows = app.locator('section:not(:has(h2:text("רעיונות שעוד לא בספר"))) .row-card');
  await expect(rows.first()).toBeInViewport({ ratio: 0.9 });
  await expect(app.getByRole('status').filter({ hasText: /אפשר לבשל עכשיו|חסר רק קצת/ })).toBeInViewport();
  const more = app.getByRole('button', { name: 'עוד מתכונים' });
  if (await more.isVisible()) await more.click();
  await expect(rows).toHaveCount(promised);
  // אף מתכון לא חסר יותר משלושה דברים
  for (const text of await rows.locator('.row-note').allInnerTexts()) expect(text.split('.')[0].split(',').length).toBeLessThanOrEqual(3);
});

test('"אפשר לבשל עכשיו" עומד רק מעל מה שלא חסר בו כלום', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  await app.getByRole('button', { name: 'עוד מצרכים' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה יש בבית?' });
  for (const name of ['אורז', 'ביצים', 'בצל', 'עגבניות']) await sheet.getByRole('button', { name, exact: true }).click();
  await sheet.getByRole('button', { name: /להראות/ }).click();
  const group = (title: string) => app.locator('section', { has: app.getByRole('heading', { name: title, exact: true }) }).locator('.row-note');
  await expect(group('אפשר לבשל עכשיו').first()).toBeVisible();
  for (const note of await group('אפשר לבשל עכשיו').allInnerTexts()) expect(note).not.toContain('חסר');
  await expect(group('חסר רק קצת').first()).toBeVisible();
  for (const note of await group('חסר רק קצת').allInnerTexts()) expect(note).toContain('חסר');
  // מה שכבר נוסף לקניות לא מוצע שוב
  const row = app.locator('.row-card', { has: app.getByRole('button', { name: /להוסיף לקניות/ }) }).first();
  const title = await row.locator('strong').innerText();
  await row.getByRole('button', { name: /להוסיף לקניות/ }).click();
  await expect(app.locator('.row-card', { hasText: title }).getByRole('button', { name: 'מה שחסר כבר ברשימת הקניות' })).toBeVisible();
});

test('רעיון מהאפליקציה לפי מה שיש בבית: נפתח בנגיעה, ובעוד אחת נכנס לספר', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  for (const name of ['קישואים', 'חלב']) await app.getByRole('button', { name, exact: true }).click();
  // סופגניות רק חולקות את החלב
  await expect(app.locator('.row-card', { hasText: 'סופגניות' })).toHaveCount(0);
  const ideas = app.locator('section', { has: app.getByRole('heading', { name: 'רעיונות שעוד לא בספר' }) }).locator('.row-card');
  await expect(ideas.first()).toContainText('פשטידת קישואים');
  await expect(ideas.first()).toContainText('חסר: ');
  expect(await ideas.count()).toBeLessThanOrEqual(3);
  await ideas.first().getByRole('button').click();
  const sheet = app.getByRole('dialog', { name: 'רעיון למתכון' });
  await expect(sheet).toContainText('מצרכים');
  await sheet.getByRole('button', { name: 'להוסיף לספר' }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'פשטידת קישואים' })).toBeVisible();
  // עכשיו הוא מהספר, ולא מוצע שוב
  await go(app, '/what');
  await expect(app.locator('.row-card', { hasText: 'פשטידת קישואים' })).toHaveCount(1);
  await expect(app.locator('.row-card', { hasText: 'פשטידת קישואים' }).getByRole('button', { name: /להוסיף לקניות/ })).toBeVisible();
});

test('הבסיסיים קודם, ובלי מצרכים מוזרים', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  const chips = app.locator('.what-have .chip');
  await expect(chips.first()).toHaveText('ביצים');
  await expect(chips.nth(1)).toHaveText('תפוחי אדמה');
  await expect(chips).toHaveCount(12);
  await app.getByRole('button', { name: 'עוד מצרכים' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה יש בבית?' });
  for (const odd of [/סודה/, /גרידת/, /תמצית/, /חלמונים/]) await expect(sheet.getByRole('button', { name: odd })).toHaveCount(0);
});

test.describe('ימים מיוחדים', () => {
  const at = async (app: Page, time: string) => {
    await app.clock.setFixedTime(new Date(time));
    await app.reload();
  };

  test('ביום כיפור אין הצעות לבישול, לא בבית ולא ב"מה לבשל?"', async ({ app }) => {
    await at(app, '2027-10-11T09:00:00+03:00');
    await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
    await expect(app.getByText('הצעה להיום')).toHaveCount(0);
    await go(app, '/what');
    await expect(app.getByRole('heading', { name: 'גמר חתימה טובה' })).toBeVisible();
    await expect(app.locator('.row-card')).toHaveCount(0);
  });

  test('כשפסח יוצא כבר לא מדברים עליו, ובליל שבת אין "מתאים לשבת"', async ({ app }) => {
    await at(app, '2027-04-28T15:00:00+03:00');
    await go(app, '/what');
    const passover = app.getByText('בפסח מופיעים כאן רק מתכונים בלי חמץ');
    await expect(passover).toBeVisible();
    await at(app, '2027-04-28T21:00:00+03:00');
    await go(app, '/what');
    await expect(app.locator('.row-card')).toHaveCount(3);
    await expect(passover).toHaveCount(0);
    await expect(app.getByText('מתאים לפסח')).toHaveCount(0);

    await at(app, '2026-11-27T11:00:00+02:00');
    await expect(app.locator('.row-card')).toHaveCount(3);
    await at(app, '2026-11-27T21:00:00+02:00');
    await expect(app.locator('.row-card')).toHaveCount(3);
    await expect(app.getByText('מתאים לשבת')).toHaveCount(0);
  });

  test('בפסח לא מציעים חמץ, אבל בחיפוש ובספר הוא נשאר', async ({ app }) => {
    await at(app, '2027-04-24T09:00:00+03:00');
    await go(app, '/what');
    const names = new Set<string>();
    for (let i = 0; i < 4; i++) {
      for (const name of await app.locator('.row-card strong').allTextContents()) names.add(name);
      await app.getByRole('button', { name: 'רעיונות אחרים' }).click();
    }
    expect(names.size).toBeGreaterThan(3);
    for (const name of names) expect(name).not.toMatch(/עוגת|עוגיות|חלה|שניצל|קציצות|סופגניות/);
    await go(app, '/');
    await app.getByRole('searchbox').fill('עוגת שוקולד');
    await expect(app.locator('.recipe-card').first()).toContainText('עוגת שוקולד');
  });
});

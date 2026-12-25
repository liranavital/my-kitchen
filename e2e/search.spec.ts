import type { Page } from '@playwright/test';
import { expect, go, test } from './app';
import { auditScreen } from './audit';

const search = (app: Page, query: string) => app.getByRole('searchbox').fill(query);
const cards = (app: Page) => app.locator('.recipe-card');

test('מילים של יום-יום מוצאות את המתכון', async ({ app }) => {
  for (const [query, title] of [
    ['משהו מתוק', 'עוגת שוקולד'],
    ['עוגות', 'עוגת שוקולד'],
    ['קציצה', 'קציצות'],
    ['עוגיה', 'עוגיות'],
    ['שקשוקא', 'שקשוקה'],
    ['שקולד', 'שוקולד'],
    ['קצצות', 'קציצות'],
  ]) {
    await search(app, query);
    await expect(cards(app).first(), query).toContainText(title);
  }
  await search(app, 'מתוק');
  await expect(cards(app).filter({ hasText: /שניצל|שקשוקה|תפוחי אדמה/ })).toHaveCount(0);
});

test('אין בספר: רעיון מהאפליקציה, שנפתח בנגיעה אחת ובעוד אחת נכנס לספר', async ({ app }) => {
  await search(app, 'לביבות');
  await expect(app.getByRole('status').filter({ hasText: 'אין בספר, אבל יש לי רעיון' })).toBeVisible();
  await expect(app.getByRole('button', { name: 'להוסיף מתכון' })).toBeVisible();
  await app.getByRole('button', { name: /לביבות תפוחי אדמה/ }).click();
  const sheet = app.getByRole('dialog', { name: 'רעיון למתכון' });
  await expect(sheet).toContainText('מצרכים');
  await sheet.getByRole('button', { name: 'להוסיף לספר' }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'לביבות תפוחי אדמה' })).toBeVisible();
  // הוא כבר בספר: החיפוש מוצא אותו שם, ולא מציע אותו שוב
  await go(app, '/');
  await search(app, 'לביבות');
  await expect(cards(app)).toContainText('לביבות תפוחי אדמה');
  await expect(app.getByText('אין בספר, אבל יש לי רעיון')).toHaveCount(0);
});

test('מתכון שיצא מהספר: אומרים את זה, ומחזירים אותו מתוך החיפוש', async ({ app }) => {
  await go(app, '/recipe/seed-schnitzel');
  await app.getByRole('button', { name: 'להוציא מהספר' }).click();
  await app.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await search(app, 'שניצל');
  await expect(app.getByRole('status').filter({ hasText: 'המתכון הזה יצא מהספר' })).toBeVisible();
  await app.getByRole('button', { name: /להחזיר את שניצל/ }).click();
  await expect(app.getByText('המתכון חזר לספר')).toBeVisible();
  await expect(cards(app)).toHaveCount(1);
  await expect(cards(app)).toContainText('שניצל');
});

test('משפט שלם, ומילה שלא מוכרת: מראים את מה שקרוב, ואומרים שזה לא בדיוק', async ({ app }) => {
  const heading = (text: string | RegExp) => app.getByRole('status').filter({ hasText: text });
  for (const [query, title] of [
    ['מרק של סבתא', 'מרק'],
    ['הקציצות של סבתא', 'קציצות'],
    ['עוגת שוקולד של רותי', 'עוגת שוקולד'],
    ['אורז עם שקדים', 'אורז'],
  ]) {
    await search(app, query);
    await expect(heading('אין בדיוק כזה. אולי'), query).toBeVisible();
    await expect(cards(app).first(), query).toContainText(title);
    await expect(app.getByText('לא מצאתי')).toHaveCount(0);
  }
  // אלה מובנים עד הסוף, ולכן בלי הסתייגות
  for (const [query, title] of [
    ['ליל שבת', 'חלה'],
    ['משהו חם לחורף', 'מרק'],
    ['תוספת לשניצל', 'אורז'],
  ]) {
    await search(app, query);
    await expect(heading(/^מצאתי/), query).toBeVisible();
    await expect(cards(app).filter({ hasText: title }).first(), query).toBeVisible();
  }
  // הרעיון קרוב יותר ממה שבספר, ולכן הוא ראשון
  await search(app, 'עוגת גבינה של רותי');
  await expect(app.getByRole('status').first()).toHaveText('אין בספר, אבל יש לי רעיון');
  await expect(app.getByRole('button', { name: /עוגת גבינה אפויה/ })).toBeVisible();
});

test('שום דבר לא מתאים: הסבר קצר ולהוסיף מתכון', async ({ app }) => {
  await search(app, 'זזז');
  await expect(app.getByText('עוד לא מצאתי')).toBeVisible();
  await search(app, 'זזזזזז');
  await expect(app.getByText('לא מצאתי בספר מתכון עם "זזזזזז"')).toBeVisible();
  await app.getByRole('button', { name: 'להוסיף מתכון' }).click();
  await expect(app.getByRole('heading', { name: 'מתכון חדש' })).toBeVisible();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`תוצאות החיפוש ומה שיש בבית קריאים גם בטקסט גדול במסך צר: ${scheme}`, async ({ app }) => {
    await app.setViewportSize({ width: 320, height: 844 });
    await app.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.evaluate(() => localStorage.setItem('mk:textSize', 'xlarge'));
    await app.reload();
    for (const query of ['לביבות', 'פיתה', 'שקולד', 'זזזזזז', 'מרק של סבתא', 'עוגת גבינה של רותי']) {
      await search(app, query);
      await app.waitForTimeout(150);
      expect.soft(await auditScreen(app), query).toEqual([]);
    }
    await go(app, '/what');
    await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
    await app.getByRole('button', { name: 'קישואים' }).click();
    await expect(app.locator('.row-card').first()).toBeVisible();
    expect.soft(await auditScreen(app), 'לא קרוב').toEqual([]);
    await app.getByRole('button', { name: 'ביצים', exact: true }).click();
    await app.waitForTimeout(150);
    expect.soft(await auditScreen(app), 'חסר קצת').toEqual([]);
  });
}

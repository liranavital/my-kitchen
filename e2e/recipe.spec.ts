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

test('המצרכים עוברים לקניות, בלי מה שיש בבית, ורק פעם אחת', async ({ app }) => {
  await go(app, SHAKSHUKA);
  await app.getByRole('button', { name: 'לקניות' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה צריך לקנות?' });
  // שמן ותבלינים בדרך כלל יש: הם שם, אבל לא מסומנים. כמון נגמר, ובצל דווקא יש
  await expect(sheet.getByRole('heading', { name: 'בדרך כלל יש בבית' })).toBeVisible();
  await expect(sheet.getByRole('checkbox', { name: 'שמן זית' })).not.toBeChecked();
  await sheet.getByText('כמון').click();
  await sheet.getByText('בצל').click();
  await sheet.getByRole('button', { name: /להוסיף לרשימה/ }).click();
  await expect(sheet).toBeHidden();
  await app.getByRole('button', { name: 'לרשימה' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('קניות');
  await expect(app.getByRole('main')).toContainText('כמון');
  await expect(app.getByRole('main')).toContainText('6 ביצים');
  await expect(app.getByRole('main')).not.toContainText('שמן זית');
  await expect(app.getByRole('main')).not.toContainText('בצל');

  // בפעם השנייה מה שכבר ברשימה לא מסומן, אחרת היו נכנסות 12 ביצים
  await go(app, SHAKSHUKA);
  await app.getByRole('button', { name: 'לקניות' }).click();
  await expect(sheet.getByRole('heading', { name: 'כבר ברשימת הקניות' })).toBeVisible();
  await expect(sheet.getByRole('checkbox', { name: 'ביצים' })).not.toBeChecked();
  await expect(sheet.getByRole('checkbox', { name: 'בצל' })).toBeChecked();
});

test('לב מוסיף לאהובים ומוריד', async ({ app }) => {
  await go(app, '/recipe/seed-challah');
  await app.getByRole('button', { name: 'לאהובים' }).click();
  await expect(app.getByRole('button', { name: 'אהוב' })).toHaveAttribute('aria-pressed', 'true');
  await go(app, '/category/favorites');
  await expect(app.getByText('חלה מתוקה לשבת')).toBeVisible();
});

test('כתוב למעלה כמה זמן מחכים, ומתי צריך להתחיל ערב קודם', async ({ app }) => {
  await go(app, '/recipe/seed-challah');
  await expect(app.getByText('ועוד שעתיים המתנה')).toBeVisible();
  await expect(app.getByText('מתחילים ערב קודם')).toHaveCount(0);

  await go(app, '/new/soak');
  await app.getByLabel('איך קוראים למתכון?').fill('שעועית של סבתא');
  await app.getByRole('textbox', { name: 'שלב 1', exact: true }).fill('משרים את השעועית במים קרים כל הלילה');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByText('מתחילים ערב קודם')).toBeVisible();
});

test('מתכון מודפס על דף אחד, שחור על לבן גם כשהטלפון במצב כהה', async ({ app }) => {
  await app.emulateMedia({ colorScheme: 'dark' });
  await go(app, SHAKSHUKA);
  await expect(app.getByRole('button', { name: 'מתחילים לבשל' })).toBeVisible();
  const pdf = await app.pdf({ preferCSSPageSize: true });
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1);

  await app.emulateMedia({ media: 'print', colorScheme: 'dark' });
  await expect(app.getByRole('button')).toHaveCount(0);
  await expect(app.getByText('מהמטבח של')).toBeVisible();
  const look = await app.evaluate(() => {
    const color = (selector: string) => getComputedStyle(document.querySelector(selector)!).color;
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    return { text: color('.ing-text'), sideBySide: box('.recipe-steps').right <= box('.recipe-needs').left && Math.abs(box('.recipe-steps').top - box('.recipe-needs').top) < 5 };
  });
  expect(look).toEqual({ text: 'rgb(51, 35, 26)', sideBySide: true });
});

test('הכפילה את המנות אחרי שהמצרכים כבר ברשימה: הכמויות מתעדכנות, ולא נוספות', async ({ app }) => {
  const list = app.locator('.shop-list');
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'לקניות' }).click();
  await app.getByRole('button', { name: /להוסיף לרשימה/ }).click();
  await go(app, '/shopping');
  await expect(list.filter({ hasText: 'ביצים' })).toContainText('6 ביצים');

  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'כפול' }).click();
  await app.getByRole('button', { name: 'לקניות' }).click();
  await expect(app.getByRole('dialog')).toContainText('ברשימה רשומה כמות אחרת');
  await app.getByRole('button', { name: /לעדכן את הרשימה/ }).click();
  await expect(app.getByRole('status').filter({ hasText: 'רשימת הקניות עודכנה' })).toBeVisible();
  await go(app, '/shopping');
  await expect(list.filter({ hasText: 'ביצים' })).toContainText('12 ביצים');
});

test('"כמו במתכון" הוא לא בחירה: אחרי תיקון של מספר המנות הכמויות הן בדיוק מה שכתבה', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  const first = app.locator('.ingredients .ing-text').first();
  const before = await first.innerText();
  await app.getByRole('button', { name: 'כפול' }).click();
  await expect(first).not.toHaveText(before);
  await app.getByRole('button', { name: 'כמו במתכון' }).click();
  await app.getByRole('button', { name: 'עריכה' }).click();
  await app.getByLabel('מנות', { exact: true }).fill('8');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.locator('.recipe-meta')).toContainText('8 מנות');
  await expect(first).toHaveText(before);
  await expect(app.getByText('הכמויות כאן')).toHaveCount(0);
});

test('מתכון שיש בו רק שם: אין "לקניות" ואין מספר מנות', async ({ app }) => {
  await go(app, '/new/bare');
  await app.getByLabel('איך קוראים למתכון?').fill('הקובה של רבקה');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  const anyway = app.getByRole('dialog').getByRole('button', { name: /לשמור/ });
  await expect(anyway.or(app.getByRole('heading', { level: 1, name: 'הקובה של רבקה' })).first()).toBeVisible();
  if (await anyway.isVisible()) await anyway.click();
  await expect(app.getByRole('heading', { level: 1, name: 'הקובה של רבקה' })).toBeVisible();
  await expect(app.getByRole('button', { name: 'לקניות' })).toHaveCount(0);
  await expect(app.locator('.recipe-page')).not.toContainText('מנות');
});

import type { Page } from '@playwright/test';
import { expect, go, test } from './app';
import { auditScreen } from './audit';

const SHAKSHUKA = '/recipe/seed-shakshuka';
const messageIn = async (page: Page, name: string) => new URL((await page.getByRole('link', { name }).getAttribute('href'))!).searchParams.get('text')!;
const openShare = async (page: Page) => {
  await page.getByRole('button', { name: 'לשלוח' }).click();
  await expect(page.getByRole('dialog', { name: 'לשלוח את המתכון' })).toBeVisible();
};

/** עותק שנשלח מהטלפון הישן, עם מתכון אחד שלה */
const COPY = {
  name: 'המטבח של אמא - עותק של הספר 25.12.2026.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify({ app: 'my-kitchen', version: 2, recipes: [{ id: 'mine', title: 'הקציצות של פרח', categories: ['mains'], ingredients: ['חצי קילו בשר'], steps: ['מטגנים'], notes: '', createdAt: 5, updatedAt: 9 }] }),
  ),
};

test.describe('מתכון לאחות', () => {
  test('בוואטסאפ נשלח רק המתכון, במילים ובכמויות שעל המסך, בלי קישור', async ({ app }) => {
    await go(app, SHAKSHUKA);
    await app.getByRole('button', { name: 'כפול' }).click();
    await openShare(app);
    const text = await messageIn(app, 'בוואטסאפ');
    expect(text).toContain('*מצרכים:*');
    expect(text).toContain('• 6 כפות שמן זית');
    expect(text).not.toMatch(/https?:|#\/import/);
  });

  test('ההערות שלה נשלחות רק אם היא מסמנת', async ({ app }) => {
    await go(app, SHAKSHUKA);
    await openShare(app);
    expect(await messageIn(app, 'בוואטסאפ')).not.toContain('טיפ ממני');
    await app.getByRole('dialog').getByText('לשלוח גם את ההערות שלי').click();
    expect(await messageIn(app, 'בוואטסאפ')).toContain('טיפ ממני');
  });

  test('גם בדרך אחרת נשלח רק המתכון', async ({ app }) => {
    await app.evaluate(() => {
      navigator.share = async (data) => void ((window as unknown as { sent: ShareData }).sent = data!);
    });
    await go(app, SHAKSHUKA);
    await openShare(app);
    await app.getByRole('button', { name: 'בדרך אחרת' }).click();
    await expect(app.getByRole('dialog')).toHaveCount(0);
    const { text } = await app.evaluate(() => (window as unknown as { sent: ShareData }).sent);
    expect(text).toContain('*אופן ההכנה:*');
    expect(text).not.toMatch(/https?:/);
  });

  test('מתכון שהוא צילום של דף מהמחברת: שולחים את התמונה', async ({ app }) => {
    await app.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async (data) => void ((window as unknown as { sent: ShareData }).sent = data!);
    });
    await go(app, '/new/notebook');
    await app.getByLabel('איך קוראים למתכון?').fill('הדף של סבתא');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await app.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
    await expect(app.getByRole('button', { name: 'להחליף תמונה' })).toBeVisible();
    await app.getByRole('button', { name: 'לשמור בספר' }).click();
    // אין מה לבשל שלב אחרי שלב. קוראים מהתמונה
    await app.getByRole('button', { name: 'לקרוא מהתמונה' }).click();
    await expect(app.getByRole('dialog', { name: 'הדף של סבתא' }).getByRole('button', { name: 'להגדיל' })).toBeVisible();
    await app.goBack();
    await openShare(app);
    expect(await auditScreen(app)).toEqual([]);
    // במילים היה נשלח רק השם
    await expect(app.getByRole('link', { name: 'בוואטסאפ' })).toHaveCount(0);
    await app.getByRole('button', { name: 'לשלוח את התמונה' }).click();
    await expect(app.getByRole('dialog')).toHaveCount(0);
    expect(await app.evaluate(() => (window as unknown as { sent: ShareData }).sent.files!.map((f) => f.name))).toEqual(['הדף של סבתא.jpg']);
  });

  test('למישהי שיש לה ספר כזה: משפט קצר וקישור, שנפתח אצלה ונכנס לספר', async ({ app, browser, baseURL }) => {
    await go(app, SHAKSHUKA);
    await openShare(app);
    const text = await messageIn(app, 'למישהי שיש לה ספר כזה');
    const [hello, how, link] = text.split('\n');
    expect(hello).toContain('שקשוקה');
    expect(how).toContain('לוחצים על הקישור');
    expect(link.startsWith(`${baseURL}/#/import/`)).toBe(true);

    // אצל האחות: גם בלחיצה על הקישור, וגם כשמדביקים את ההודעה כולה
    const sister = await (await browser.newContext({ locale: 'he-IL' })).newPage();
    await sister.goto(link);
    await expect(sister.getByRole('button', { name: 'להוסיף לספר שלי' }).or(sister.getByText('כבר בספר שלך'))).toBeVisible();
    await sister.goto(`${baseURL}/#/add`);
    await sister.getByRole('button', { name: 'שלחו לי מתכון' }).click();
    await sister.getByRole('dialog').getByRole('textbox').fill(text);
    await sister.getByRole('button', { name: 'להמשיך' }).click();
    await expect(sister).toHaveURL(/#\/import\//);
    await sister.context().close();
  });
});

test.describe('טלפון חדש', () => {
  test('מהמסך הראשון מחזירים את הספר מתוך העותק, ונוחתים בו', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'כבר יש לי ספר. להחזיר אותו' }).click();
    const sheet = page.getByRole('dialog', { name: 'להחזיר את הספר' });
    await expect(sheet.getByText('עותקים שהטלפון שמר לבד')).toHaveCount(0);
    await page.getByLabel('בחירת עותק').setInputFiles(COPY);
    await expect(sheet.getByText('בעותק יש מתכון אחד, והוא יהיה בספר')).toBeVisible();
    await expect(sheet.getByText('הקציצות של פרח')).toBeVisible();
    await sheet.getByRole('button', { name: 'להחזיר לספר' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'המתכונים שלך חזרו לספר' })).toBeVisible();
    await expect(page.locator('.recipe-card', { hasText: 'הקציצות של פרח' })).toHaveCount(1);
    // החלון שנסגר יורד גם מההיסטוריה, וזה קורה רגע אחר כך
    await expect.poll(() => page.evaluate(() => (history.state as { layers?: number } | null)?.layers ?? 0)).toBe(0);
    await page.reload();
    await expect(page.locator('.recipe-card', { hasText: 'הקציצות של פרח' })).toHaveCount(1);
  });

  test('קודם נכנס מתכון מקישור: קבלת הפנים עדיין מציעה להחזיר את הספר, ולא מבטיחה שהוא כאן', async ({ app, browser, baseURL }) => {
    await go(app, `${SHAKSHUKA}/edit`);
    await app.getByLabel('איך קוראים למתכון?').fill('השקשוקה של דודה');
    await app.getByRole('button', { name: 'לשמור בספר' }).click();
    await expect(app.getByRole('heading', { name: 'השקשוקה של דודה' })).toBeVisible();
    await openShare(app);
    const link = (await messageIn(app, 'למישהי שיש לה ספר כזה')).split('\n')[2];

    const phone = await (await browser.newContext({ locale: 'he-IL' })).newPage();
    await phone.goto(link);
    await phone.getByRole('button', { name: 'להוסיף לספר שלי' }).click();
    await expect(phone).toHaveURL(/#\/recipe\//);
    await phone.goto(`${baseURL}/#/`);
    await expect(phone.getByRole('heading', { name: 'שלום, פרח' })).toBeVisible();
    await expect(phone.getByRole('button', { name: /כבר יש לי ספר/ })).toBeVisible();
    await expect(phone.getByText('כמו שהשארת אותם')).toHaveCount(0);
    await phone.context().close();
  });

  test('בחרה משהו אחר: הסבר, ואפשר לסגור ולהיכנס כרגיל', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /כבר יש לי ספר/ }).click();
    await page.getByLabel('בחירת עותק').setInputFiles({ name: 'תמונה.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('לא עותק') });
    await expect(page.getByRole('alert')).toContainText('זה לא עותק של הספר');
    await page.getByRole('button', { name: 'סגירה' }).click();
    await page.getByRole('button', { name: 'לספר המתכונים' }).click();
    await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  });
});

test('העותק נשלח עם מכתב שמסביר מה הוא ואיך מחזירים אותו', async ({ app, baseURL }) => {
  await app.evaluate(() => {
    navigator.canShare = () => true;
    navigator.share = async (data) => void ((window as unknown as { sent: unknown }).sent = { text: data!.text, name: data!.files![0].name });
  });
  await go(app, '/settings');
  await app.getByRole('button', { name: 'לשלוח עותק' }).click();
  await expect(app.getByText('העותק נשלח')).toBeVisible();
  const sent = await app.evaluate(() => (window as unknown as { sent: { text: string; name: string } }).sent);
  expect(sent.name).toMatch(/^המטבח של אמא - עותק של הספר .+\.json$/);
  expect(sent.text).toContain(`פותחים את הספר: ${baseURL}`);
  expect(sent.text).toContain('"כבר יש לי ספר. להחזיר אותו"');
});

for (const { width, size, scheme } of [
  { width: 320, size: 'xlarge', scheme: 'light' },
  { width: 390, size: 'normal', scheme: 'dark' },
] as const)
  test(`הגיליונות קריאים ונוחים ללחיצה: ${width}, ${size}, ${scheme}`, async ({ app }) => {
    await app.setViewportSize({ width, height: 700 });
    await app.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await app.evaluate((s) => {
      localStorage.setItem('mk:textSize', s);
    }, size);
    await app.reload();
    const close = () => app.getByRole('button', { name: 'סגירה' }).click();

    await go(app, SHAKSHUKA);
    await openShare(app);
    await expect(app.getByRole('link', { name: 'למישהי שיש לה ספר כזה' })).toBeVisible();
    expect.soft(await auditScreen(app), 'לשלוח מתכון').toEqual([]);
    await close();

    await go(app, '/settings');
    await app.getByText('איך עושים את זה?').click();
    expect.soft(await auditScreen(app), 'הגדרות').toEqual([]);
    await app.getByRole('button', { name: 'להחזיר מתוך עותק' }).click();
    expect.soft(await auditScreen(app), 'להחזיר מתוך עותק').toEqual([]);
    await close();

    await go(app, '/add');
    await app.getByRole('button', { name: 'שלחו לי מתכון' }).click();
    await app.getByRole('dialog').getByRole('textbox').fill('המרק של אמא');
    await app.getByRole('button', { name: 'להמשיך' }).click();
    await expect(app.getByRole('button', { name: 'זה כן מתכון, להמשיך איתו' })).toBeVisible();
    expect.soft(await auditScreen(app), 'קישור או הודעה').toEqual([]);
  });

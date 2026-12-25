import type { Page, Route } from '@playwright/test';
import { auditScreen } from './audit';
import { expect, go, test } from './app';

/** צילום של דף מהמחברת. בלי מפתח השרת לא קורא כלום, ולכן כאן התשובה שלו מדומה. כל השאר אמיתי */

const RECIPE = {
  readable: true,
  title: 'עוגת דבש של סבתא רחל',
  category: 'desserts',
  servings: 12,
  prepMinutes: 20,
  cookMinutes: 50,
  from: 'סבתא רחל',
  ingredients: ['3 ביצים', 'כוס דבש', '2½ כוסות קמח'],
  steps: ['מערבבים הכול', 'אופים 50 דקות ב-170 מעלות'],
  notes: 'לא לפתוח את התנור באמצע',
  uncertain: ['לא ברור אם כתוב 2 או 2½ כוסות קמח'],
};

type Sent = { images: { media_type: string; data: string }[] };

/** answers: מה השרת עונה, לפי הסדר. מחזיר את מה שנשלח אליו */
async function server(app: Page, answers: { status?: number; body: unknown }[], needsCode = false) {
  const sent: { body: Sent; code: string }[] = [];
  await app.route('**/api/scan', async (route: Route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true, needsCode } });
    sent.push({ body: route.request().postDataJSON() as Sent, code: decodeURIComponent(route.request().headers()['x-family-code'] ?? '') });
    const { status = 200, body } = answers[Math.min(sent.length, answers.length) - 1];
    return route.fulfill({ status, json: body });
  });
  return sent;
}

/** תמונה עם רקע שקוף, כמו צילום מסך או ציור */
const picture = async (app: Page, width: number, height: number) => ({
  name: 'page.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    await app.evaluate(
      ([w, h]) => {
        const c = document.createElement('canvas');
        [c.width, c.height] = [w, h];
        c.getContext('2d')!.fillRect(w / 2, h / 2, 10, 10);
        return c.toDataURL('image/png').split(',')[1];
      },
      [width, height],
    ),
    'base64',
  ),
});

/** צבע הפינה וגודל התמונה שנשלחה */
const look = (app: Page, data: string) =>
  app.evaluate(async (d) => {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${d}`;
    await img.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [img.width, img.height];
    const pen = c.getContext('2d')!;
    pen.drawImage(img, 0, 0);
    return { size: [img.width, img.height], corner: [...pen.getImageData(2, 2, 1, 1).data.slice(0, 3)] };
  }, data);

const open = async (app: Page) => {
  await go(app, '/add');
  await app.getByRole('button', { name: /לצלם מתכון/ }).click();
};

test('מצלמים דף, והמתכון נפתח לבדיקה עם מה שלא היה ברור', async ({ app }) => {
  const sent = await server(app, [{ body: { recipe: RECIPE } }]);
  await open(app);
  await app.locator('input[type=file][multiple]').setInputFiles([await picture(app, 2800, 1400), await picture(app, 300, 200)]);
  await expect(app.getByRole('img', { name: 'דף 2' })).toBeVisible();
  expect(await auditScreen(app)).toEqual([]);
  await app.getByRole('button', { name: 'לקרוא את המתכון' }).click();

  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגת דבש של סבתא רחל');
  await expect(app.getByText('לא ברור אם כתוב 2 או 2½ כוסות קמח')).toBeVisible();
  // דף גדול קטן, קטן נשאר כמו שהוא, ורקע שקוף הוא דף לבן ולא שחור
  expect(await look(app, sent[0].body.images[0].data)).toEqual({ size: [1400, 700], corner: [255, 255, 255] });
  expect(await look(app, sent[0].body.images[1].data)).toEqual({ size: [300, 200], corner: [255, 255, 255] });

  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('עוגת דבש של סבתא רחל');
  await expect(app.getByText('2½ כוסות קמח')).toBeVisible();
  await expect(app.locator('img.recipe-hero')).toHaveAttribute('src', /^data:image\/jpeg/);
});

test('כשלא מצליחים לקרוא: הצילום נשאר, ואפשר לנסות שוב. גם מילת הקוד נשאלת פעם אחת', async ({ app }) => {
  const sent = await server(app, [{ status: 422, body: { error: 'unreadable' } }, { status: 401, body: { error: 'bad_code' } }, { body: { recipe: RECIPE } }], true);
  await open(app);
  await app.locator('input[type=file][multiple]').setInputFiles(await picture(app, 300, 200));
  await app.getByRole('button', { name: 'לקרוא את המתכון' }).click();
  await expect(app.getByRole('alert')).toContainText('כדאי לצלם קרוב יותר');
  await expect(app.getByRole('img', { name: 'דף 1' })).toBeVisible();

  await app.getByRole('button', { name: 'לקרוא את המתכון' }).click();
  await expect(app.getByRole('alert')).toContainText('מילת הקוד לא מתאימה');
  await app.getByLabel('מילת הקוד של המשפחה').fill('קציצות');
  await app.getByRole('button', { name: 'לקרוא את המתכון' }).click();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגת דבש של סבתא רחל');
  expect(sent.map((s) => s.code)).toEqual(['', '', 'קציצות']);
});

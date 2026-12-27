import type { Page } from '@playwright/test';
import { encodeRecipe } from '../src/lib/shareLink';
import { FIXTURES } from '../src/test/fixtures';
import type { Recipe } from '../src/types';
import { expect, go, test } from './app';
import { auditScreen } from './audit';
import { draftSaved, fillBook } from './phone';

/** layout.spec בודק כל מסך כמו שהוא נפתח. כאן: מה שנפתח מעליו, מה שריק, ומה שגדול מדי */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first();
const sheet = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name });
const SHAKSHUKA = '/recipe/seed-shakshuka';
const LINK = 'https://www.recipes-example.com/kugel';
const LONG = 'עוגת־שוקולד־ותפוזים־חגיגית־של־סבתא־רחל־מהמושב, עם קרם וניל, אגוזים מסוכרים, פירות יער ועוד קצת מכל מה שנשאר במזווה';
const WORD = 'אאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאאא';
const base: Recipe = { ...FIXTURES[0], id: 'long', createdAt: 1, updatedAt: 1 };
const long: Recipe = {
  ...base,
  title: LONG,
  from: WORD,
  notes: `${WORD} https://example.com/${'a'.repeat(120)}`,
  story: WORD,
  tags: [WORD.slice(0, 30), 'פרווה'],
  source: { site: `www.${'very-long-name-'.repeat(5)}example.com`, url: LINK },
  ingredients: [`${WORD}:`, `1½ כוסות ${WORD}`, '2 כוסות קמח כוסמין מלא מנופה היטב, אבל אפשר גם קמח רגיל אם זה מה שיש בבית', '1-1½ כוסות מים'],
  steps: [`${WORD}: מערבבים`, `אופים 1½ שעות ${WORD}`],
};
const bare: Recipe = { ...base, id: 'bare', title: 'רק שם', ingredients: [], steps: [], notes: '', categories: ['desserts'], tags: [], prepMinutes: 0, cookMinutes: 0 };

const setTimers = (page: Page, timers: object[]) => page.evaluate((t) => localStorage.setItem('mk:timers', JSON.stringify(t)), timers);
const timer = (id: string, over: object = {}) => ({ id, label: 'שלב 3', detail: LONG, about: `…אופים ${WORD.slice(0, 20)} 1½ שעות`, recipeId: 'seed-shakshuka', total: 5400, endAt: Date.now() + 5_000_000, pausedRemaining: null, ringing: false, ...over });

/** מביא את האפליקציה למצב, ומחזיר כשהוא על המסך */
type State = [name: string, open: (app: Page) => Promise<void>];

const GROUPS: Record<string, State[]> = {
  'בית וחיפוש': [
    ['תוצאות חיפוש', async (app) => {
      await go(app, '/');
      await app.getByRole('searchbox').fill('עוגה');
      await expect(app.getByRole('status').filter({ hasText: 'מצאתי' })).toBeVisible();
    }],
    ['אין תוצאות', async (app) => {
      await app.getByRole('searchbox').fill(WORD);
      await expect(app.getByRole('status').filter({ hasText: 'לא מצאתי בספר' })).toBeVisible();
    }],
    ['קבלת הפנים', async (app) => {
      await app.addInitScript(() => localStorage.removeItem('mk:welcomed'));
      await go(app, '/');
      await app.reload();
      await expect(app.getByRole('heading', { name: 'שלום, פרח' })).toBeVisible();
    }],
    ['טלפון חדש', async (app) => {
      await button(app, 'כבר יש לי ספר').click();
      await expect(app.getByRole('dialog')).toBeVisible();
    }],
  ],
  'מה יש בבית': [
    ['התאמות', async (app) => {
      await go(app, '/what');
      await button(app, 'לפי מה שיש בבית').click();
      await app.locator('.what-have .chip').first().click();
      await expect(app.locator('.rows li').first()).toBeVisible();
    }],
    ['כל המצרכים', async (app) => {
      await button(app, 'עוד מצרכים').click();
      await expect(sheet(app, 'מה יש בבית?')).toBeVisible();
    }],
    ['אין מתכון עם המצרך', async (app) => {
      await app.getByRole('dialog').getByRole('searchbox').fill(WORD);
      await expect(app.getByText('עוד אין לי מתכון עם המצרך הזה.')).toBeVisible();
    }],
  ],
  'מתכון וקניות': [
    ['לשלוח', async (app) => {
      await go(app, SHAKSHUKA);
      await button(app, 'לשלוח').click();
      await expect(sheet(app, 'לשלוח את המתכון')).toBeVisible();
    }],
    ['להוציא מהספר', async (app) => {
      await app.keyboard.press('Escape');
      await expect(app.getByRole('dialog')).toHaveCount(0);
      await button(app, 'להוציא מהספר').click();
      await expect(sheet(app, 'להוציא מהספר?')).toBeVisible();
    }],
    ['הערה פתוחה', async (app) => {
      await app.keyboard.press('Escape');
      await expect(app.getByRole('dialog')).toHaveCount(0);
      await button(app, /להוסיף הערה שלי|לשנות את ההערה/).click();
      await expect(app.getByLabel('ההערות שלי')).toBeVisible();
    }],
    ['מה לקנות', async (app) => {
      await button(app, 'לקניות').click();
      await expect(sheet(app, 'מה צריך לקנות?')).toBeVisible();
      await app.getByRole('dialog').locator('.ing').first().click();
    }],
    ['ההודעה אחרי ההוספה', async (app) => {
      await button(app, /להוסיף לרשימה/).click();
      await expect(app.getByRole('dialog')).toHaveCount(0);
      await expect(button(app, 'לרשימה')).toBeVisible();
    }],
    ['רשימת קניות', async (app) => {
      await go(app, '/shopping');
      await app.getByLabel('מה להוסיף לרשימה?').fill(WORD);
      await app.keyboard.press('Enter');
      await app.locator('.shop-list .ing').first().click();
      await expect(button(app, 'להוציא את מה שסימנתי')).toBeVisible();
    }],
  ],
  'בישול וטיימרים': [
    ['מצרכים', async (app) => {
      await go(app, `${SHAKSHUKA}/cook`);
      await button(app, 'מצרכים').click();
      await expect(sheet(app, /מצרכים ל-/)).toBeVisible();
    }],
    ['בחירת זמן', async (app) => {
      await app.keyboard.press('Escape');
      await expect(app.getByRole('dialog')).toHaveCount(0);
      await app.locator('.cook-tools').getByRole('button', { name: 'טיימר' }).click();
      await expect(sheet(app, 'טיימר לכמה זמן?')).toBeVisible();
    }],
    ['סוף הבישול', async (app) => {
      await app.keyboard.press('Escape');
      await expect(app.getByRole('dialog')).toHaveCount(0);
      const steps = Number((await app.getByText(/שלב 1 מתוך \d+/).innerText()).match(/\d+$/)![0]);
      for (let step = 2; step <= steps; step++) {
        await app.getByRole('button', { name: 'הבא' }).click();
        await expect(app.getByText(`שלב ${step} מתוך`)).toBeVisible();
      }
      await button(app, 'סיימתי!').click();
      await expect(app.getByRole('heading', { name: /בתיאבון/ })).toBeVisible();
    }],
    ['שלושה טיימרים מעל הבית', async (app) => {
      await go(app, '/');
      await setTimers(app, [timer('a'), timer('b', { detail: undefined, about: undefined }), timer('c', { pausedRemaining: 90 })]);
      await app.reload();
      await expect(app.getByRole('region', { name: 'טיימרים' }).getByRole('button')).toHaveCount(3);
    }],
    ['שלושה טיימרים מעל הבישול', async (app) => {
      await go(app, `${SHAKSHUKA}/cook`);
      await expect(app.locator('.cook-text')).toBeVisible();
    }],
    ['טיימר פתוח', async (app) => {
      await go(app, '/');
      await app.getByRole('region', { name: 'טיימרים' }).getByRole('button').first().click();
      await expect(button(app, 'לא צריך יותר את הטיימר')).toBeVisible();
    }],
    ['הזמן נגמר', async (app) => {
      await setTimers(app, [timer('a', { endAt: Date.now() - 200_000 }), timer('b', { endAt: Date.now() - 1000 })]);
      await app.reload();
      await expect(app.getByRole('alertdialog')).toBeVisible();
    }],
  ],
  'הוספה': [
    ['תיבת ההדבקה', async (app) => {
      await go(app, '/add');
      await button(app, 'שלחו לי מתכון').click();
      await expect(sheet(app, 'שלחו לי מתכון')).toBeVisible();
    }],
    ['אתר שחוסם', async (app) => {
      await app.route('**/api/import*', (r) => r.fulfill({ status: 422, json: { error: 'blocked' } }));
      await app.getByRole('dialog').getByRole('textbox').fill(LINK);
      await button(app, 'להמשיך').click();
      await expect(app.getByRole('alert')).toContainText('האתר הזה לא נותן לי לקרוא');
    }],
    ['בלי אינטרנט', async (app) => {
      await app.route('**/api/import*', (r) => r.abort());
      await button(app, 'לנקות ולהתחיל מחדש').click();
      await app.getByRole('dialog').getByRole('textbox').fill(LINK);
      await button(app, 'להמשיך').click();
      await expect(app.getByRole('alert')).toContainText('אין כרגע אינטרנט');
    }],
    ['המתכון בדרך', async (app) => {
      await app.route('**/api/import*', () => undefined);
      await button(app, 'לנסות שוב').click();
      await expect(app.getByRole('status').filter({ hasText: 'המתכון בדרך' })).toBeVisible();
    }],
    ['רעיונות', async (app) => {
      await button(app, 'סגירה').click();
      await expect(app.getByRole('dialog')).toHaveCount(0);
      await button(app, /לחפש רעיון/).click();
      await expect(app.locator('.idea').first()).toBeVisible();
    }],
    ['רעיון אחד', async (app) => {
      await app.locator('.idea button').first().click();
      await expect(sheet(app, 'רעיון למתכון')).toBeVisible();
    }],
    ['אין רעיון כזה', async (app) => {
      await button(app, 'לכל הרעיונות').click();
      await app.getByRole('dialog').getByRole('searchbox').fill(WORD);
      await expect(app.locator('.ideas-none')).toBeVisible();
    }],
  ],
  'טופס': [
    ['חסר שם, והכול פתוח', async (app) => {
      await go(app, '/new/states');
      await app.getByText('עוד פרטים').click();
      await app.getByLabel('מצרך 1', { exact: true }).fill(`2 כוסות ${WORD}`);
      await app.getByLabel('שלב 1', { exact: true }).fill(LONG);
      await button(app, 'לשמור בספר').click();
      await expect(app.getByRole('alert')).toHaveText('רק חסר שם למתכון');
    }],
    ['שינוי הסדר', async (app) => {
      await button(app, 'עוד מצרך').click();
      await app.keyboard.type('מלח');
      await button(app, 'לשנות את הסדר').click();
      await expect(button(app, 'סיימתי לסדר')).toBeVisible();
    }],
    ['התחלת ולא סיימת', async (app) => {
      await app.getByLabel('איך קוראים למתכון?').fill(LONG);
      await button(app, 'חזרה').click();
      await expect(app.locator('.unfinished li')).toHaveCount(1);
    }],
    ['עריכה עם תמונה', async (app) => {
      await go(app, `${SHAKSHUKA}/edit`);
      await app.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
      await expect(button(app, 'להחליף תמונה')).toBeVisible();
    }],
    ['לשמור את השינויים?', async (app) => {
      await button(app, 'חזרה').click();
      await expect(sheet(app, 'לשמור את השינויים?')).toBeVisible();
    }],
  ],
  'קישור מהמשפחה ועותקים': [
    ['מתכון שנשלח', async (app) => {
      await go(app, `/import/${await encodeRecipe(long)}`);
      await expect(button(app, 'להוסיף לספר שלי')).toBeVisible();
    }],
    ['קישור קטוע', async (app) => {
      await go(app, '/import/abc');
      await expect(app.getByRole('heading', { name: 'הקישור לא שלם' })).toBeVisible();
    }],
    ['להחזיר מתוך עותק', async (app) => {
      await go(app, '/settings');
      await button(app, 'להחזיר מתוך עותק').click();
      await app.getByLabel('בחירת עותק').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
      await expect(app.getByRole('alert')).toBeVisible();
    }],
    ['מה נשלח ללירן', async (app) => {
      await app.evaluate(() => {
        const where = Array.from({ length: 3 }, (_, i) => `index-${'x'.repeat(40)}${i}.js:123456:123456`).join(' < ');
        const days = Array.from({ length: 28 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
        localStorage.setItem('mk:logbook', JSON.stringify({ days, faults: [{ day: days[0], screen: 'recipe', kind: 'TypeError', where, times: 3 }] }));
      });
      await go(app, '/');
      await go(app, '/settings');
      await app.getByText('לראות מה נשלח').click();
      await expect(app.locator('.logbook-text')).toContainText('3 פעמים');
    }],
  ],
  'מתכונים קיצוניים': [
    ['שם ארוך בבית', async (app) => {
      await fillBook(app, [long, bare]);
      await go(app, '/');
      await app.reload();
      await expect(app.locator('.recipe-card')).toHaveCount(2);
    }],
    ['שם ארוך במתכון', async (app) => {
      await go(app, '/recipe/long');
      await expect(app.getByRole('heading', { level: 1 })).toHaveText(LONG);
    }],
    ['שם ארוך בגיליון', async (app) => {
      await button(app, 'להוציא מהספר').click();
      await expect(sheet(app, 'להוציא מהספר?')).toBeVisible();
    }],
    ['שם ארוך בבישול', async (app) => {
      await go(app, '/recipe/long/cook');
      await button(app, 'הבא').click();
      await expect(app.getByRole('button', { name: /^טיימר ל/ })).toBeVisible();
    }],
    ['שם ארוך בעריכה', async (app) => {
      await go(app, '/recipe/long/edit');
      await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue(LONG);
    }],
    ['מתכון עם שם בלבד', async (app) => {
      await go(app, '/recipe/bare');
      await expect(button(app, 'להשלים את המתכון')).toBeVisible();
    }],
    ['בישול בלי שלבים', async (app) => {
      await go(app, '/recipe/bare/cook');
      await expect(app.getByRole('heading', { level: 1 })).toBeVisible();
    }],
    ['קישור במקום שם, במתכון שלא נגמר', async (app) => {
      await go(app, '/new/link');
      await app.getByLabel('איך קוראים למתכון?').fill(LINK + WORD);
      await draftSaved(app, LINK + WORD);
      await go(app, '/');
      await expect(button(app, /התחלת לכתוב/)).toBeVisible();
    }],
    ['אותו דבר במסך ההוספה', async (app) => {
      await go(app, '/add');
      await expect(button(app, /להמשיך לכתוב/)).toBeVisible();
    }],
    ['הוא יצא מהרשימה', async (app) => {
      await button(app, /להסיר את/).click();
      await expect(app.locator('.toast.show')).toContainText('יצא מהרשימה');
    }],
  ],
  'ספר ריק': [
    ['בית', async (app) => {
      await fillBook(app, []);
      await go(app, '/');
      await app.reload();
      await expect(app.getByText('הספר מחכה למתכון הראשון שלך')).toBeVisible();
    }],
    ['קטגוריה', async (app) => {
      await go(app, '/category/soups');
      await expect(app.getByRole('heading', { level: 1 })).toBeVisible();
    }],
    ['מה לבשל', async (app) => {
      await go(app, '/what');
      await expect(app.getByText('הספר עוד ריק')).toBeVisible();
    }],
  ],
};

const LOOKS = [
  { name: 'רגיל', width: 390, size: 'normal', scheme: 'light' },
  { name: 'גדול מאוד, מסך צר, כהה', width: 320, size: 'xlarge', scheme: 'dark' },
] as const;

for (const look of LOOKS)
  for (const [group, states] of Object.entries(GROUPS))
    test(`${group}: ${look.name}`, async ({ app }) => {
      await app.setViewportSize({ width: look.width, height: 780 });
      await app.emulateMedia({ colorScheme: look.scheme, reducedMotion: 'reduce' });
      await app.evaluate((size) => localStorage.setItem('mk:textSize', size), look.size);
      await app.reload();
      for (const [name, open] of states)
        await test.step(name, async () => {
          await open(app);
          expect.soft(await auditScreen(app), name).toEqual([]);
        });
    });

test('ספר עם 300 מתכונים נפתח ומחפש מהר', async ({ app }) => {
  await fillBook(app, Array.from({ length: 300 }, (_, i) => ({ ...FIXTURES[i % FIXTURES.length], id: `r${i}`, title: `${FIXTURES[i % FIXTURES.length].title} ${i}`, createdAt: i, updatedAt: i })));
  await app.reload();
  await expect(app.locator('.recipe-card')).toHaveCount(300);
  const took = await app.evaluate(async () => {
    const box = document.querySelector<HTMLInputElement>('input[type=search]')!;
    const start = performance.now();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, '299');
    box.dispatchEvent(new Event('input', { bubbles: true }));
    while (document.querySelectorAll('.recipe-card').length !== 1) await new Promise(requestAnimationFrame);
    return performance.now() - start;
  });
  // הטלפון שלה איטי פי כמה מהמחשב הזה
  expect(took).toBeLessThan(500);
});

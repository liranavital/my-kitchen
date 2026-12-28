import type { Page } from '@playwright/test';
import { encodeRecipe } from '../src/lib/shareLink';
import type { Recipe } from '../src/types';
import { expect, go, test } from './app';

const LINK = 'https://www.recipes-example.com/kugel';
const IMPORTED = {
  title: 'קוגל אטריות מתוק',
  ingredients: ['500 גרם אטריות', '4 ביצים'],
  steps: ['מבשלים את האטריות.', 'אופים 45 דקות.'],
  cookMinutes: 45,
  source: { site: 'מתכונים לדוגמה', url: LINK },
};
const MESSAGE = 'עוגת תפוחים של שרה\nמצרכים:\n3 תפוחים\n2 כוסות קמח\nהכנה:\nמערבבים הכול\nאופים 40 דקות';

/** השדות של הטופס, במקום אחד */
const form = (page: Page) => ({
  title: page.getByLabel('איך קוראים למתכון?'),
  save: page.getByRole('button', { name: 'לשמור בספר' }),
});
const ingredient = (page: Page, n: number) => page.getByLabel(`מצרך ${n}`, { exact: true });
const step = (page: Page, n: number) => page.getByLabel(`שלב ${n}`, { exact: true });
async function expectLines(page: Page, line: typeof step, texts: string[]) {
  for (const [i, text] of texts.entries()) await expect(line(page, i + 1)).toHaveValue(text);
  await expect(line(page, texts.length + 1)).toHaveCount(0);
}
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const box = (page: Page) => page.getByRole('dialog').getByRole('textbox');

/** פותח את התיבה, כותב בה ולוחץ "להמשיך" */
async function pasteByHand(page: Page, text: string) {
  await go(page, '/add');
  await button(page, 'שלחו לי מתכון').click();
  await box(page).fill(text);
  await button(page, 'להמשיך').click();
}

const inBook = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Recipe[]>((resolve, reject) => {
        const open = indexedDB.open('my-kitchen');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('recipes').objectStore('recipes').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result);
          };
        };
      }),
  );

test.describe('קישור או הודעה', () => {
  test('קישור שהועתק נכנס בלחיצה אחת, עם המקור', async ({ app, context, browserName }) => {
    // ב-WebKit אין הרשאה נפרדת לכתיבה
    await context.grantPermissions(browserName === 'webkit' ? ['clipboard-read'] : ['clipboard-read', 'clipboard-write']);
    let asked = '';
    await app.route('**/api/import*', (r) => {
      asked = new URL(r.request().url()).searchParams.get('url')!;
      return r.fulfill({ json: { recipe: IMPORTED } });
    });
    await app.evaluate((link) => navigator.clipboard.writeText(`תראי איזה יופי ${link}`), LINK);
    await go(app, '/add');
    await button(app, 'שלחו לי מתכון').click();
    await button(app, 'להדביק').click();

    await expect(form(app).title).toHaveValue(IMPORTED.title);
    await expectLines(app, ingredient, IMPORTED.ingredients);
    await expectLines(app, step, IMPORTED.steps);
    await expect(app.getByText('מילאתי בשבילך')).toBeVisible();
    expect(asked).toBe(LINK);

    // שום דבר לא נכנס לספר לפני שהיא שומרת
    expect((await inBook(app)).some((r) => r.title === IMPORTED.title)).toBe(false);
    await form(app).save.click();
    await expect(app).toHaveURL(/#\/recipe\//);
    expect((await inBook(app)).find((r) => r.title === IMPORTED.title)?.source).toEqual(IMPORTED.source);
  });

  test('בלוג בלי מתכון מסודר: המתכון נקרא מהטקסט, ואומרים לה לבדוק', async ({ app }) => {
    await app.route('**/api/import*', (r) => r.fulfill({ json: { recipe: { ...IMPORTED, notes: 'טעים יותר למחרת', guessed: true } } }));
    await pasteByHand(app, LINK);
    await expect(form(app).title).toHaveValue(IMPORTED.title);
    await expect(app.getByRole('status').filter({ hasText: 'כדאי לבדוק שלא חסר שום מצרך' })).toBeVisible();
    await expect(app.getByText('מילאתי בשבילך')).toHaveCount(0);
    await form(app).save.click();
    await expect(app).toHaveURL(/#\/recipe\//);
    await expect(app.getByRole('main')).toContainText('טעים יותר למחרת');
  });

  test('אתר שחוסם: הסבר, הקישור נשאר, וממשיכים עם הטקסט מהדף', async ({ app }) => {
    await app.route('**/api/import*', (r) => r.fulfill({ status: 422, json: { error: 'blocked' } }));
    await pasteByHand(app, LINK);

    const alert = app.getByRole('alert');
    await expect(alert).toContainText('האתר הזה לא נותן לי לקרוא');
    await expect(alert.getByRole('link', { name: 'לפתוח את הדף' })).toHaveAttribute('href', LINK);
    await expect(box(app)).toHaveValue(LINK);

    // הלכה לאתר והאפליקציה נטענה מחדש: הקישור וההסבר עדיין כאן
    await app.reload();
    await button(app, 'שלחו לי מתכון').click();
    await expect(box(app)).toHaveValue(LINK);
    await expect(alert).toBeVisible();

    await box(app).fill(`${LINK}\n${MESSAGE}`);
    await button(app, 'להמשיך').click();
    await expect(form(app).title).toHaveValue('עוגת תפוחים של שרה');
    await form(app).save.click();
    await expect(app).toHaveURL(/#\/recipe\//);
    expect((await inBook(app)).find((r) => r.title === 'עוגת תפוחים של שרה')?.source?.url).toBe(LINK);
  });

  test('הודעה אחרת אחרי קישור שנכשל לא מקבלת את השם והמקור של הדף ההוא', async ({ app }) => {
    const page = { title: 'שם של דף אחר', image: null, source: IMPORTED.source };
    await app.route('**/api/import*', (r) => r.fulfill({ status: 422, json: { error: 'no_recipe', page } }));
    await pasteByHand(app, LINK);
    await expect(app.getByRole('alert')).toBeVisible();
    await button(app, 'סגירה').click();
    await expect(app.getByRole('dialog')).toHaveCount(0);

    await pasteByHand(app, MESSAGE);
    await expect(form(app).title).toHaveValue('עוגת תפוחים של שרה');
    await form(app).save.click();
    await expect(app).toHaveURL(/#\/recipe\//);
    expect((await inBook(app)).find((r) => r.title === 'עוגת תפוחים של שרה')?.source).toBeUndefined();
  });

  test('בלי אינטרנט: לנסות שוב מאותו מקום', async ({ app }) => {
    await app.route('**/api/import*', (r) => r.abort());
    await pasteByHand(app, LINK);
    await expect(app.getByRole('alert')).toContainText('אין כרגע אינטרנט');

    await app.unroute('**/api/import*');
    await app.route('**/api/import*', (r) => r.fulfill({ json: { recipe: IMPORTED } }));
    await button(app, 'לנסות שוב').click();
    await expect(form(app).title).toHaveValue(IMPORTED.title);
  });

  test('ביטול באמצע מחזיר לתיבה עם מה שהדביקה', async ({ app }) => {
    await app.route('**/api/import*', () => undefined); // האתר לא עונה
    await pasteByHand(app, LINK);
    await expect(app.getByRole('status')).toContainText('המתכון בדרך אלייך');
    await button(app, 'לעצור').click();
    await expect(box(app)).toHaveValue(LINK);
    await expect(app.getByRole('alert')).toHaveCount(0);
  });

  test('הודעה עם מתכון ממלאת את הטופס', async ({ app }) => {
    await pasteByHand(app, MESSAGE);
    await expect(form(app).title).toHaveValue('עוגת תפוחים של שרה');
    await expectLines(app, ingredient, ['3 תפוחים', '2 כוסות קמח']);
    await expectLines(app, step, ['מערבבים הכול', 'אופים 40 דקות']);

    // בפעם הבאה התיבה ריקה
    await go(app, '/add');
    await button(app, 'שלחו לי מתכון').click();
    await expect(box(app)).toHaveValue('');
  });

  test('הודעה שהיא לא מתכון: אומרים את זה, לא פותחים טופס, ואפשר להמשיך בכל זאת', async ({ app }) => {
    await pasteByHand(app, 'כל הכבוד על העוגה! היה טעים מאוד');
    await expect(app.getByRole('status').filter({ hasText: 'אולי הועתקה הודעה אחרת?' })).toBeVisible();
    await expect(box(app)).toHaveValue('כל הכבוד על העוגה! היה טעים מאוד');
    await expect(button(app, 'להמשיך')).toHaveCount(1); // רק "זה כן מתכון, להמשיך איתו"

    await box(app).fill(MESSAGE);
    await expect(app.getByText('אולי הועתקה הודעה אחרת?')).toHaveCount(0);
    await box(app).fill('המרק של אמא');
    await button(app, 'להמשיך').click();
    await button(app, 'זה כן מתכון').click();
    await expect(form(app).title).toHaveValue('המרק של אמא');
    await expect(app.getByText('נשאר להשלים את המצרכים')).toBeVisible();
  });

  test('מתכון בפסקה אחת מתחלק לשם, מצרכים ושלבים', async ({ app }) => {
    await pasteByHand(app, 'עוגת גזר. 3 גזרים, 2 כוסות קמח וכוס סוכר. מגררים את הגזר. מערבבים הכול ואופים 40 דקות. בהצלחה! ❤️');
    await expect(form(app).title).toHaveValue('עוגת גזר');
    await expectLines(app, ingredient, ['3 גזרים', '2 כוסות קמח', 'כוס סוכר']);
    await expectLines(app, step, ['מגררים את הגזר.', 'מערבבים הכול ואופים 40 דקות.']);
    await expect(app.getByText('מילאתי בשבילך')).toBeVisible();
  });

  test('סיפור בוואטסאפ: השם נמצא בתוכו, המצרכים עוברים לרשימה, ואומרים לה לבדוק', async ({ app }) => {
    await pasteByHand(app, 'פרחי מה שלומך חמודה? 😘 הבטחתי לך אז הנה, הפשטידה של דליה. לוקחים 3 תפוחי אדמה ומגררים, מוסיפים 2 בצלים קצוצים, 4 ביצים וחצי כוס קמח. אופים 50 דקות.');
    await expect(form(app).title).toHaveValue('הפשטידה של דליה');
    await expectLines(app, ingredient, ['3 תפוחי אדמה', '2 בצלים קצוצים', '4 ביצים', 'חצי כוס קמח']);
    await expectLines(app, step, ['לוקחים 3 תפוחי אדמה ומגררים', 'מוסיפים 2 בצלים קצוצים, 4 ביצים וחצי כוס קמח.', 'אופים 50 דקות.']);
    await expect(app.getByText('כדאי לבדוק שלא חסר שום מצרך')).toBeVisible();
    await expect(app.getByText('מילאתי בשבילך')).toHaveCount(0);
  });

  test('שני מתכונים בהודעה אחת: הראשון נפתח, והשני מחכה בהוספה', async ({ app }) => {
    await pasteByHand(app, 'סלט כרוב\nחצי כרוב לבן\n2 כפות חומץ\nכף סוכר\nקוצצים ומערבבים\n\nסלט גזר\n5 גזרים\n2 שיני שום\nמגררים ומתבלים');
    await expect(form(app).title).toHaveValue('סלט כרוב');
    await expectLines(app, ingredient, ['חצי כרוב לבן', '2 כפות חומץ', 'כף סוכר']);
    await expect(app.getByText('היו כאן שני מתכונים')).toBeVisible();
    await form(app).save.click();
    await expect(app.getByRole('heading', { level: 1, name: 'סלט כרוב' })).toBeVisible();
    await go(app, '/add');
    await button(app, /להמשיך לכתוב\s*סלט גזר/).click();
    await expectLines(app, ingredient, ['5 גזרים', '2 שיני שום']);
  });

  test('אתר שחסם ולא נקרא ממנו כלום: "לכתוב בעצמי" פותח טופס ולא נתקע', async ({ app }) => {
    await app.route('**/api/import*', (r) => r.fulfill({ status: 422, json: { error: 'blocked' } }));
    await pasteByHand(app, LINK);
    await button(app, 'לכתוב את המתכון בעצמי').click();
    await form(app).title.fill('קוגל שהעתקתי');
    await form(app).save.click();
    await expect(app).toHaveURL(/#\/recipe\//);
    expect((await inBook(app)).some((r) => r.title === 'קוגל שהעתקתי')).toBe(true);
  });

  test('אין מקום בטלפון: המתכון נפתח, והשמירה אומרת את האמת ולא מאבדת כלום', async ({ app }) => {
    await app.evaluate(() => {
      const full = () => {
        throw new DOMException('', 'QuotaExceededError');
      };
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        return this === localStorage ? full() : real.call(this, key, value);
      };
      IDBObjectStore.prototype.put = IDBObjectStore.prototype.add = full;
    });
    await pasteByHand(app, MESSAGE);
    await expectLines(app, ingredient, ['3 תפוחים', '2 כוסות קמח']);
    await form(app).save.click();
    await expect(app.getByText('לא הצלחתי לשמור')).toBeVisible();
    await expect(form(app).title).toHaveValue('עוגת תפוחים של שרה');
    await expectLines(app, step, ['מערבבים הכול', 'אופים 40 דקות']);
    expect((await inBook(app)).some((r) => r.title === 'עוגת תפוחים של שרה')).toBe(false);
  });

  test('כשהטלפון לא מרשה להדביק, מסבירים איך מדביקים ביד', async ({ app }) => {
    await app.evaluate(() => {
      navigator.clipboard.readText = () => Promise.reject(new DOMException('', 'NotAllowedError'));
    });
    await go(app, '/add');
    await button(app, 'שלחו לי מתכון').click();
    await button(app, 'להדביק').click();
    await expect(app.getByRole('status')).toContainText('לחיצה ארוכה');
    await expect(box(app)).toBeFocused();
  });

  test('שיתוף מאפליקציה אחרת באנדרואיד מתחיל לעבוד לבד, פעם אחת', async ({ app }) => {
    await app.route('**/api/import*', (r) => r.fulfill({ status: 422, json: { error: 'no_recipe' } }));
    await app.goto(`/?shareTitle=${encodeURIComponent('קוגל')}&shareText=${encodeURIComponent(LINK)}`);
    await expect(app.getByRole('alert')).toContainText('לא מצאתי מתכון מסודר');
    expect(new URL(app.url()).search).toBe('');

    await app.reload();
    await expect(app.getByRole('heading', { level: 1, name: 'מתכון חדש' })).toBeVisible();
    await expect(app.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('לחפש רעיון', () => {
  test('בלי חיפוש ברשת: אומרים שהמתכונים מהאפליקציה, ובלחיצה אחד מהם בספר, בלי טופס', async ({ page }) => {
    // ספר ריק, כדי שכל הרעיונות יהיו חדשים בשבילה
    await page.addInitScript(() => {
      localStorage.setItem('mk:welcomed', '2');
      localStorage.setItem('my-kitchen:seeded', '1');
    });
    await page.route('**/api/search*', (r) => r.fulfill({ json: { enabled: false } }));
    await page.goto('/#/add');
    await button(page, 'לחפש רעיון').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'מתכונים שכתובים באפליקציה' })).toBeVisible();
    await expect(dialog).not.toContainText('מהאינטרנט');

    const first = dialog.getByRole('listitem').first().getByRole('button');
    await first.click();
    const title = await dialog.locator('article h2').innerText();
    await button(page, 'להוסיף לספר').click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    const saved = (await inBook(page)).filter((r) => r.title === title);
    expect(saved).toHaveLength(1);
    expect(saved[0].ingredients.length).toBeGreaterThan(1);

    // לא נשאר שום "התחלת לכתוב": היא לא כתבה כלום
    await go(page, '/');
    await expect(page.locator('.recipe-card')).toHaveCount(1);
    await expect(page.getByText('התחלת לכתוב')).toHaveCount(0);
  });

  test('התחרטה על רעיון שהוסיפה: "להוציא" מוציא אותו וחוזרים למקום שממנו באה', async ({ app }) => {
    await go(app, '/category/soups');
    const before = (await inBook(app)).length;
    await app.locator('.row-open').first().click();
    await button(app, 'להוסיף לספר').click();
    await expect(app).toHaveURL(/#\/recipe\//);
    expect(await inBook(app)).toHaveLength(before + 1);
    await app.getByRole('button', { name: 'להוציא', exact: true }).click();
    await expect(app.getByRole('heading', { level: 1, name: 'מרקים' })).toBeVisible();
    await expect(app.getByText('המתכון יצא מהספר')).toBeVisible();
    expect(await inBook(app)).toHaveLength(before);
  });

  test('אין מקום בטלפון: אומרים את האמת, והרעיון נשאר פתוח', async ({ app }) => {
    await go(app, '/category/soups');
    await app.locator('.row-open').first().click();
    await app.evaluate(() => {
      IDBObjectStore.prototype.put = IDBObjectStore.prototype.add = () => {
        throw new DOMException('', 'QuotaExceededError');
      };
    });
    await button(app, 'להוסיף לספר').click();
    await expect(app.getByText('לא הצלחתי להוסיף את המתכון')).toBeVisible();
    await expect(app).toHaveURL(/#\/category\/soups/);
    await expect(button(app, 'להוסיף לספר')).toBeEnabled();
  });

  test('לא נמצא: גוגל עם מה שחיפשה', async ({ app }) => {
    await app.route('**/api/search*', (r) => r.fulfill({ json: { enabled: false } }));
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await app.getByRole('searchbox').fill('זזזזז');
    await expect(app.getByText('אין באפליקציה מתכון של "זזזזז"')).toBeVisible();
    const href = await app.getByRole('link', { name: 'לחפש בגוגל' }).getAttribute('href');
    expect(new URL(href!).searchParams.get('q')).toBe('מתכון זזזזז');
  });

  test('שרת איטי: מה שהקלידה בזמן ההמתנה נחפש כשהחיפוש מוכן', async ({ app }) => {
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    await app.route('**/api/search*', async (r) => {
      await waiting;
      await r.fulfill({ json: { enabled: false } });
    });
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await app.getByRole('searchbox').fill('זזזזז');
    await expect(app.getByText('רגע, מחפשים')).toBeVisible();
    answer();
    await expect(app.getByText('אין באפליקציה מתכון של "זזזזז"')).toBeVisible();
    // ומכאן ממשיכים לחפש תוך כדי כתיבה
    await app.getByRole('searchbox').fill('עוגה');
    await expect(app.getByRole('dialog').getByRole('listitem').first()).toContainText('עוג');
    await expect(button(app, 'עוגה')).toHaveAttribute('aria-pressed', 'true');
  });

  test('שרת איטי עם חיפוש ברשת: מה שהקלידה בזמן ההמתנה נחפש ברשת, ולא המילה מהפעם הקודמת', async ({ app }) => {
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    const asked: string[] = [];
    await app.route('**/api/search*', async (r) => {
      const q = new URL(r.request().url()).searchParams.get('q');
      if (q === null) {
        await waiting;
        return r.fulfill({ json: { enabled: true } });
      }
      asked.push(q);
      await r.fulfill({ json: { results: [{ id: q, title: `מתכון של ${q}`, site: 'מתכונים לדוגמה', summary: '', url: LINK }] } });
    });
    await app.evaluate(() => sessionStorage.setItem('mk:ideaQuery', JSON.stringify('עוגה')));
    await app.reload();
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await app.getByRole('searchbox').fill('פשטידה');
    answer();
    await expect(button(app, /מתכון של פשטידה/)).toBeVisible();
    // מכאן כל חיפוש עולה מכסה, ולכן מחכים ל"לחפש"
    await app.getByRole('searchbox').fill('מרק');
    await button(app, 'לחפש').last().click();
    await expect(button(app, /מתכון של מרק/)).toBeVisible();
    expect(asked).toEqual(['פשטידה', 'מרק']);
  });

  test('"אין מתכון כזה" נאמר רק על מילה שכבר נבדקה', async ({ app }) => {
    await app.route('**/api/search*', (r) => r.fulfill({ json: { enabled: false } }));
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await app.getByRole('searchbox').fill('זזזזז');
    await expect(app.getByText('אין באפליקציה מתכון של "זזזזז"')).toBeVisible();
    await app.evaluate(() => {
      const said = ((window as unknown as { said: string[] }).said = []) as string[];
      new MutationObserver(() => said.push(document.querySelector('.ideas-none')?.textContent ?? '')).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await app.getByRole('searchbox').fill('עוגה');
    await expect(app.getByRole('dialog').getByRole('listitem').first()).toBeVisible();
    expect(await app.evaluate(() => (window as unknown as { said: string[] }).said.filter((t) => t.includes('עוגה')))).toEqual([]);
  });

  test('החיפוש ברשת נפל אחרי שהמשיכה להקליד: מחפשים את מה שכתוב עכשיו', async ({ app }) => {
    let fail = () => {};
    const waiting = new Promise<void>((resolve) => (fail = resolve));
    await app.route('**/api/search*', async (r) => {
      if (!r.request().url().includes('q=')) return r.fulfill({ json: { enabled: true } });
      await waiting;
      await r.fulfill({ status: 503, json: { error: 'failed' } });
    });
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await button(app, 'עוגה').click();
    await app.getByRole('searchbox').fill('זזזזז');
    fail();
    await expect(app.getByText('החיפוש באינטרנט לא עובד כרגע')).toBeVisible();
    await expect(app.getByText('אין באפליקציה מתכון של "זזזזז"')).toBeVisible();
  });

  test('חיפוש ברשת: בוחרים תוצאה והיא נפתחת בטופס', async ({ app }) => {
    await app.route('**/api/search*', (r) =>
      r.fulfill({
        json: r.request().url().includes('q=') ? { results: [{ id: '1', title: 'קוגל אטריות', site: 'מתכונים לדוגמה', summary: 'מתוק ופשוט', url: LINK }] } : { enabled: true },
      }),
    );
    await app.route('**/api/import*', (r) => r.fulfill({ json: { recipe: IMPORTED } }));
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await app.getByRole('searchbox').fill('קוגל');
    await button(app, 'לחפש').last().click();
    await expect(app.getByRole('heading', { name: 'מתכונים מהאינטרנט' })).toBeVisible();
    await button(app, /קוגל אטריות.*מתכונים לדוגמה/).click();
    await expect(form(app).title).toHaveValue(IMPORTED.title);
  });

  test('החיפוש ברשת נפל: מתכוני האפליקציה, בלי להעמיד פנים', async ({ app }) => {
    await app.route('**/api/search*', (r) => (r.request().url().includes('q=') ? r.fulfill({ status: 503, json: { error: 'bad_key' } }) : r.fulfill({ json: { enabled: true } })));
    await go(app, '/add');
    await button(app, 'לחפש רעיון').click();
    await button(app, 'עוגה').click();
    await expect(app.getByText('החיפוש באינטרנט לא עובד כרגע')).toBeVisible();
    await expect(app.getByRole('heading', { name: 'מתכונים שכתובים באפליקציה' })).toBeVisible();
  });
});

test.describe('מתכון מהמשפחה', () => {
  const recipe = { id: 'x', title: 'חמין של דודה מרים', categories: ['shabbat'], tags: [], prepMinutes: 20, cookMinutes: 600, servings: 8, ingredients: ['כוס חיטה', '4 תפוחי אדמה'], steps: ['שמים הכול בסיר.', 'מבשלים כל הלילה.'], notes: '', from: 'דודה מרים', createdAt: 0, updatedAt: 0 } as unknown as Recipe;

  test('נכנס לספר בלחיצה אחת, ובפעם השנייה נפתח במקום להיכנס שוב', async ({ app }) => {
    const path = `/import/${await encodeRecipe(recipe)}`;
    await go(app, path);
    await expect(app.getByText('שלחו לך מתכון של דודה מרים')).toBeVisible();
    await button(app, 'להוסיף לספר שלי').click();
    await expect(app).toHaveURL(/#\/recipe\//);
    await expect(app.getByRole('heading', { name: recipe.title }).first()).toBeVisible();

    // גם כאן אפשר להתחרט, כמו בכל מתכון שנכנס בלי טופס
    await app.getByRole('button', { name: 'להוציא', exact: true }).click();
    await expect(app.getByText('המתכון יצא מהספר')).toBeVisible();
    expect((await inBook(app)).filter((r) => r.title === recipe.title)).toHaveLength(0);
    await go(app, path);
    await button(app, 'להוסיף לספר שלי').click();
    await expect(app).toHaveURL(/#\/recipe\//);

    await go(app, path);
    await expect(app.getByText('כבר בספר שלך')).toBeVisible();
    await button(app, 'לפתוח אותו').click();
    await expect(app).toHaveURL(/#\/recipe\//);
    expect((await inBook(app)).filter((r) => r.title === recipe.title)).toHaveLength(1);
  });

  test('אפשר גם להדביק את ההודעה שקיבלה', async ({ app }) => {
    await pasteByHand(app, `שלחתי לך מתכון!\nhttps://kitchen-example.com/#/import/${await encodeRecipe(recipe)}`);
    await expect(app.getByRole('heading', { name: recipe.title })).toBeVisible();
    await expect(button(app, 'להוסיף לספר שלי')).toBeVisible();
  });

  test('קישור שנחתך מקבל הסבר ודרך חזרה', async ({ app }) => {
    await go(app, '/import/abcdefabcdefabcdefabcdef');
    await expect(app.getByRole('heading', { name: 'הקישור לא שלם' })).toBeVisible();
    await button(app, 'לספר המתכונים').click();
    await expect(app).toHaveURL(/#\/$/);
  });
});

test('לכתוב מתכון: טופס ריק, ומה שהתחילה מחכה לה גם אחרי סגירה', async ({ app }) => {
  await go(app, '/add');
  await button(app, 'לכתוב מתכון').click();
  await expect(form(app).title).toHaveValue('');
  await form(app).title.fill('עוגיות של יום שישי');
  await expect(async () => {
    await go(app, '/add');
    await expect(button(app, /להמשיך לכתוב\s*עוגיות של יום שישי/)).toBeVisible({ timeout: 1000 });
  }).toPass();

  await app.reload();
  await button(app, /להמשיך לכתוב\s*עוגיות של יום שישי/).click();
  await expect(form(app).title).toHaveValue('עוגיות של יום שישי');

  await go(app, '/add');
  await button(app, 'להסיר את עוגיות של יום שישי').click();
  await expect(button(app, /להמשיך:/)).toHaveCount(0);
  await button(app, 'להחזיר').click();
  await expect(button(app, /להמשיך לכתוב\s*עוגיות של יום שישי/)).toBeVisible();
});

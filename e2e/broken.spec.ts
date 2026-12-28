import type { Page } from '@playwright/test';
import { FIXTURES } from '../src/test/fixtures';
import { expect, go, sheetGone, test } from './app';
import { auditScreen } from './audit';
import { draftSaved, fillBook, inBook, leaveApp, stored } from './phone';

/** מנסים לשבור: זיכרון פגום, אחסון חסום, סגירה באמצע, שני חלונות ושעון שזז. הספר חייב להיפתח תמיד */

const LOCAL = ['mk:welcomed', 'mk:textSize', 'mk:shopping', 'mk:timers', 'mk:cooking', 'mk:fridge', 'mk:familyCode', 'mk:logbook', 'mk:drafts', 'my-kitchen:seeded', 'my-kitchen:seedVersion', 'my-kitchen:recipes'];
const SESSION = ['mk:query', 'mk:ideaQuery', 'mk:whatView', 'mk:whatPage', 'mk:surprise', 'mk:shared', 'mk:scanStatus', 'mk:paste', 'mk:pasteFailure'];
const GARBAGE = ['{', 'null', '5', '-1', '"שלום"', '[null]', '[5,"x"]', '{"a":1}', '[{}]', '[{"id":"a","name":5,"qty":"x","from":5,"recipeId":"seed-shakshuka","step":1e9,"at":1e15,"total":1,"endAt":1}]', 'x'.repeat(5000)];
const SCREENS = ['/', '/what', '/add', '/shopping', '/settings', '/recipe/seed-shakshuka', '/recipe/seed-shakshuka/cook', '/recipe/seed-shakshuka/edit', '/new/x'];

/** רק מסכים שקוראים משם משהו */
const SESSION_SCREENS = ['/', '/what', '/add', '/new/x'];

/** מחליף את מה ששמור, וטוען מחדש לפני שהאפליקציה מספיקה לתקן אותו */
const poison = (page: Page, store: 'localStorage' | 'sessionStorage', keys: string[], value: string) =>
  page.addInitScript(({ store, keys, value }) => keys.forEach((k) => window[store].setItem(k, value)), { store, keys, value });

/** בשלושה חלקים: על המק של GitHub כולם יחד לקחו דקה שלמה, ונפלו רק בגלל הזמן */
const PARTS = [GARBAGE.slice(0, 4), GARBAGE.slice(4, 8), GARBAGE.slice(8)];

for (const [store, keys, screens] of [['localStorage', LOCAL, SCREENS], ['sessionStorage', SESSION, SESSION_SCREENS]] as const)
  for (const [part, values] of PARTS.entries())
    test(`${store} פגום, חלק ${part + 1}: האפליקציה נפתחת, וכל המסכים עובדים`, async ({ app, context }) => {
      test.setTimeout(60_000);
      for (const value of values) {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
        await poison(page, store, keys, value);
        await page.goto('/');
        for (const path of screens) {
          await go(page, path);
          await expect.soft(page.locator('h1, .cook-text, .search-box').first(), `${value.slice(0, 40)} במסך ${path}`).toBeVisible({ timeout: 2500 });
        }
        // שני הגיליונות שזוכרים מה היה כתוב בהם
        if (store === 'sessionStorage')
          for (const sheet of [/שלחו לי מתכון/, /לחפש רעיון/]) {
            await go(page, '/');
            await go(page, '/add');
            if (!(await page.getByRole('dialog').count())) await page.getByRole('button', { name: sheet }).press('Enter', { timeout: 2500 });
            await expect.soft(page.getByRole('dialog').getByRole('heading').first(), `${value.slice(0, 40)}: ${sheet}`).toBeVisible({ timeout: 2500 });
          }
        expect.soft(errors, value.slice(0, 40)).toEqual([]);
        await page.close();
      }
      // המתכונים עצמם לא נפגעו
      await app.reload();
      await go(app, '/');
      await expect(app.locator('.recipe-card', { hasText: 'שקשוקה' })).toHaveCount(1);
    });

test.describe('מסך הבית נופל בכל פתיחה', () => {
  /** תקלה בקוד של מסך הבית, כאילו יצאה גרסה עם באג. בשם שבתקלה יש מתכון, כמו שקורה באמת */
  const breakHome = (page: Page) =>
    page.route('**/assets/*.js', async (route) => {
      const code = await (await route.fetch()).text();
      const broken = code.replace(/(className:[`"']section-title[`"'],children:)[`"']כל המתכונים[`"']/, '$1(()=>{throw new TypeError("הקציצות של סבתא")})()');
      await route.fulfill({ contentType: 'text/javascript', body: broken });
    });
  type Sent = { text: string; names: string[]; letter?: string };
  /** השיתוף של הטלפון. הוא מרשה רק מיד אחרי לחיצה, ולכן גם זה נבדק */
  const giveShare = (page: Page) =>
    page.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async (data) => {
        if (!navigator.userActivation.isActive) throw new DOMException('too late', 'NotAllowedError');
        (window as unknown as { sent: Promise<Sent> }).sent = data!.files![0].text().then((text) => ({ text, names: data!.files!.map((f) => f.name), letter: data!.text }));
        await new Promise<void>((done) => ((window as unknown as { finishShare: () => void }).finishShare = done));
      };
    });
  const mine = { ...FIXTURES[0], id: 'mine', title: 'הקציצות של סבתא', notes: 'הסוד: סודה', image: 'data:image/png;base64,iVBORw0KGgo=', favorite: true };
  /** מתכון שהאפליקציה לא יודעת לקרוא. אולי הוא זה שמפיל אותה, וגם הוא צריך להגיע */
  const unreadable = { id: 'odd', title: { broken: true }, ingredients: 'קמח' };

  test('העותק נשלח משם, עם כל המתכונים, גם אלה שאי אפשר לקרוא', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
    await go(page, '/new/half');
    await page.getByLabel('איך קוראים למתכון?').fill('עוגה באמצע');
    await draftSaved(page, 'עוגה באמצע');
    await fillBook(page, [mine, ...FIXTURES.slice(1), unreadable as never]);
    await breakHome(page);
    await giveShare(page);
    // "לפתוח את הספר" לא עוזר: המסך נופל שוב
    await page.goto('/');
    await page.reload();
    for (let i = 0; i < 2; i++) {
      await expect(page.getByRole('heading', { name: 'משהו השתבש לי' })).toBeVisible();
      await page.getByRole('button', { name: 'לפתוח את הספר' }).click();
    }
    expect(await auditScreen(page)).toEqual([]);
    // גם באותיות הכי גדולות, במסך הכי צר ובכהה
    await page.setViewportSize({ width: 320, height: 780 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.evaluate(() => localStorage.setItem('mk:textSize', 'xlarge'));
    await page.reload();
    await expect(page.getByRole('button', { name: 'לשלוח עותק' })).toBeVisible();
    expect(await auditScreen(page)).toEqual([]);
    await page.getByRole('button', { name: 'לשלוח עותק' }).click();
    // חלון השליחה פתוח: לחיצה שנייה הייתה נדחית, והמסך היה אומר שהעותק ירד לטלפון
    await expect(page.getByRole('button', { name: 'לשלוח עותק' })).toBeDisabled();
    await page.evaluate(() => (window as unknown as { finishShare: () => void }).finishShare());
    await expect(page.getByRole('status')).toHaveText('העותק נשלח.');
    await expect(page.getByRole('button', { name: 'לשלוח עותק' })).toBeEnabled();
    const { text, names } = await page.evaluate(() => (window as unknown as { sent: Promise<Sent> }).sent);
    expect(names[0]).toMatch(/^המטבח של אמא - עותק של הספר .+\.json$/);
    const copy = JSON.parse(text) as { recipes: { id: string }[]; unfinished: { draft: { title: string } }[] };
    expect(copy.recipes.map((r) => r.id).sort()).toEqual(['mine', 'odd', ...FIXTURES.slice(1).map((r) => r.id)].sort());
    expect(copy.recipes.find((r) => r.id === 'mine')).toEqual(mine);
    expect(copy.recipes.find((r) => r.id === 'odd')).toEqual(unreadable);
    expect(copy.unfinished.map((d) => d.draft.title)).toEqual(['עוגה באמצע']);

    // ובטלפון תקין העותק הזה באמת חוזר
    await page.unrouteAll();
    await fillBook(page, []);
    await page.goto('/#/settings');
    await page.reload();
    await page.getByRole('button', { name: 'להחזיר מתוך עותק' }).click();
    await page.getByLabel('בחירת עותק').setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.getByRole('button', { name: 'להחזיר לספר' }).click();
    await sheetGone(page);
    expect(await inBook(page, 'mine')).toMatchObject({ title: mine.title, notes: mine.notes, image: mine.image, favorite: true });
    // גם מה שבספר הוצג בלי שם, ולא נעלם בדרך
    expect(await inBook(page, 'odd')).toMatchObject({ title: 'מתכון בלי שם' });
  });

  test('התקלה נרשמת ביומן, בלי שם של מתכון, ורק היא שולחת אותו', async ({ page, baseURL }) => {
    const outside: string[] = [];
    page.on('request', (r) => !r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
    await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
    await breakHome(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'משהו השתבש לי' })).toBeVisible();
    await page.unrouteAll();
    await page.goto('/#/settings');
    await page.reload();
    const shown = page.locator('.logbook-text');
    await expect(shown).toBeHidden();
    await page.getByText('לראות מה נשלח').click();
    await expect(shown).toContainText('פתחתי את הספר ב-יום אחד');
    await expect(shown).toContainText(/home \| TypeError/);
    await expect(shown).not.toContainText('סבתא');
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('סבתא');
    // מה שהיא רואה הוא בדיוק מה שנשלח
    const link = page.getByRole('link', { name: 'לשלוח ללירן' });
    expect(new URL((await link.getAttribute('href'))!).searchParams.get('text')).toBe(await shown.evaluate((e) => e.textContent));
    expect(outside).toEqual([]);
  });
});

test('הטלפון לא נותן לשמור כלום בזיכרון הקטן: נכנסים לספר, מבשלים וקונים כרגיל', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await page.getByText('גדול מאוד').click();
  await page.getByRole('button', { name: 'לספר המתכונים' }).click();
  await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await go(page, '/shopping');
  await page.getByLabel('מה להוסיף לרשימה?').fill('חלב');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await go(page, '/recipe/seed-shakshuka/cook');
  await page.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  await expect(page.getByRole('region', { name: 'טיימרים' })).toBeVisible();
  await page.getByRole('button', { name: 'הבא' }).click();
  await expect(page.getByText('שלב 2 מתוך')).toBeVisible();
  await go(page, '/add');
  await page.getByRole('button', { name: /שלחו לי מתכון/ }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('עוגה\nמצרכים:\n2 כוסות קמח\nהכנה:\nאופים');
  await page.getByRole('button', { name: 'להמשיך' }).click();
  await expect(page.getByLabel('איך קוראים למתכון?')).toHaveValue('עוגה');
  expect(errors).toEqual([]);
});

test.describe('האפליקציה נסגרת באמצע', () => {
  /** השעון עומד: מה שנשמר נשמר בגלל היציאה, ולא בגלל השמירה שבאה חצי שנייה אחרי ההקלדה */
  const stopClock = async (app: Page) => {
    await app.clock.install();
    await app.reload();
    await app.clock.pauseAt(Date.now() + 60_000);
  };

  for (const [name, path, field, text] of [
    ['מתכון חדש', '/new/killed', 'איך קוראים למתכון?', 'עוגה של אמצע'],
    ['שינוי במתכון שבספר', '/recipe/seed-shakshuka/edit', 'איך קוראים למתכון?', 'שקשוקה אחרת'],
  ])
    test(`מיד אחרי האות האחרונה: ${name}`, async ({ app }) => {
      await stopClock(app);
      await go(app, path);
      await app.getByLabel(field).fill(text);
      expect(await stored(app, 'drafts')).toEqual([]);
      await leaveApp(app);
      await expect.poll(async () => (await stored(app, 'drafts')).length).toBe(1);
      await app.reload();
      await expect(app.getByLabel(field)).toHaveValue(text);
    });

  test('מיד אחרי האות האחרונה של הערה', async ({ app }) => {
    await stopClock(app);
    await go(app, '/recipe/seed-shakshuka');
    await app.getByRole('button', { name: 'לשנות את ההערה' }).click();
    await app.getByLabel('ההערות שלי').fill('פחות מלח');
    await leaveApp(app);
    const note = () => inBook(app, 'seed-shakshuka').then((r) => r.notes);
    await expect.poll(note).toBe('פחות מלח');
    await app.reload();
    await expect(app.locator('.note p')).toHaveText('פחות מלח');
  });

  test('בסופר, מיד אחרי סימון', async ({ app }) => {
    await go(app, '/shopping');
    for (const item of ['חלב', 'לחם']) {
      await app.getByLabel('מה להוסיף לרשימה?').fill(item);
      await app.keyboard.press('Enter');
    }
    await app.getByText('חלב', { exact: true }).click();
    await app.reload();
    await expect(app.getByRole('checkbox', { name: 'חלב' })).toBeChecked();
    await expect(app.getByRole('checkbox', { name: 'לחם' })).not.toBeChecked();
  });

  test('בבישול, עם טיימר: חוזרים לאותו שלב והזמן ממשיך לרוץ', async ({ app }) => {
    await go(app, '/recipe/seed-shakshuka/cook');
    await app.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
    await app.getByRole('button', { name: 'הבא' }).click();
    await app.reload();
    await expect(app.getByText('שלב 2 מתוך')).toBeVisible();
    await expect(app.getByRole('region', { name: 'טיימרים' })).toContainText(/4:5\d/);
  });

  test('בלחיצה על "לשמור בספר": המתכון בספר או מחכה בטופס, אף פעם לא נעלם', async ({ app }) => {
    for (const wait of [0, 5, 30]) {
      const title = `מרק ${wait}`;
      await go(app, `/new/save-${wait}`);
      await app.getByLabel('איך קוראים למתכון?').fill(title);
      await app.getByRole('button', { name: 'לשמור בספר' }).click({ noWaitAfter: true });
      await app.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), wait);
      await app.reload();
      await expect(app.locator('main.app').locator('h1, input').first()).toBeVisible();
      const inForm = await app.getByLabel('איך קוראים למתכון?').inputValue({ timeout: 1000 }).catch(() => '');
      await go(app, '/');
      await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
      const saved = await app.locator('.recipe-card', { hasText: title }).count();
      expect(saved === 1 || inForm === title, `אחרי ${wait} מילישניות`).toBe(true);
    }
  });
});

test('אותו מתכון נערך בשני חלונות: כל שינוי נשאר', async ({ app, context }) => {
  const other = await context.newPage();
  await other.goto('/#/recipe/seed-shakshuka/edit');
  await go(app, '/recipe/seed-shakshuka/edit');
  await app.getByLabel('מצרך 1', { exact: true }).fill('5 כפות שמן זית');
  await other.getByLabel('איך קוראים למתכון?').fill('השקשוקה שלי');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(app).not.toHaveURL(/edit/);
  await other.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(other).not.toHaveURL(/edit/);
  for (const page of [app, other]) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('השקשוקה שלי');
    await expect(page.locator('.ing-text').first()).toHaveText('5 כפות שמן זית');
  }
});

test('מתכון שיצא מהספר בחלון אחד, בזמן שהוא נערך בשני: מה שכתבה לא נעלם', async ({ app, context }) => {
  const other = await context.newPage();
  await other.goto('/#/recipe/seed-tahini/edit');
  await other.getByLabel('איך קוראים למתכון?').fill('טחינה עם סלק');
  await go(app, '/recipe/seed-tahini');
  await app.getByRole('button', { name: 'להוציא מהספר' }).click();
  await app.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(app.getByText('המתכון יצא מהספר')).toBeVisible();
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(app.getByText('המתכון חזר לספר')).toBeVisible();
  await other.reload();
  await expect(other.getByLabel('איך קוראים למתכון?')).toHaveValue('טחינה עם סלק');
});

test('שעון שזז אחורה או קדימה לא משנה את הספר ואת הרשימה', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-05-10T10:00:00') });
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.goto('/#/recipe/seed-shakshuka');
  await page.getByRole('button', { name: 'לשנות את ההערה' }).click();
  await page.getByLabel('ההערות שלי').fill('פחות מלח');
  await page.getByRole('button', { name: 'סיימתי' }).click();
  await expect(page.locator('.note p')).toHaveText('פחות מלח');
  for (const time of ['2020-01-01T10:00:00', '2039-01-01T10:00:00']) {
    await page.clock.setSystemTime(new Date(time));
    await page.reload();
    await expect(page.locator('.note p')).toHaveText(/^פחות מלח/);
    await page.getByRole('button', { name: /לשנות את ההערה/ }).click();
    await page.getByLabel('ההערות שלי').fill(`פחות מלח ${time.slice(0, 4)}`);
    await page.getByRole('button', { name: 'סיימתי' }).click();
    await expect(page.locator('.note p')).toHaveText(`פחות מלח ${time.slice(0, 4)}`);
    await page.reload();
    await expect(page.locator('.note p')).toHaveText(`פחות מלח ${time.slice(0, 4)}`);
  }
});

test('ספר מגרסה 1 נפתח עם כל מה שהיה בו', async ({ app }) => {
  const old = { ...FIXTURES[0], id: 'old', title: 'מתכון ישן', category: 'mains', secretNotes: 'הסוד', createdAt: 1, updatedAt: 1 } as Record<string, unknown>;
  for (const key of ['categories', 'notes', 'tags', 'occasions']) delete old[key];
  await fillBook(app, [old]);
  await go(app, '/recipe/old');
  await app.reload();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('מתכון ישן');
  await expect(app.locator('.note p')).toHaveText('הסוד');
  await expect(app.locator('.recipe-tags')).toContainText('עיקריות');
});

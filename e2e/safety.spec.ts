import type { Page } from '@playwright/test';
import { expect, go, test } from './app';
import { draftSaved } from './phone';

/** מצבים שבהם פעם הלך לאיבוד משהו שהיא כתבה. כל אחד מהם שוחזר לפני שתוקן */

const next = (app: Page) => app.getByRole('button', { name: 'הבא' });
const dock = (app: Page) => app.getByRole('region', { name: 'טיימרים' }).getByRole('button');
const notesOf = (app: Page) => app.locator('.note p');

async function addNote(app: Page, text: string) {
  await app.getByRole('button', { name: /להוסיף הערה שלי|לשנות את ההערה/ }).click();
  await app.getByLabel('ההערות שלי').fill(text);
}

test('שני סירים על האש: לכל אחד השלב וההערה שלו', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  await app.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  await next(app).click();
  await expect(app.getByText('שלב 2 מתוך')).toBeVisible();

  await go(app, '/recipe/seed-tahini/cook');
  while (await next(app).isVisible()) await next(app).click();
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  await expect(app.getByRole('heading', { name: /בתיאבון/ })).toBeVisible();
  await addNote(app, 'לטחינה: עוד לימון');

  // חוזרים לסיר הראשון דרך הטיימר שלו
  await dock(app).click();
  await app.getByRole('button', { name: 'לעבור לבישול הזה' }).click();
  await expect(app.getByText('שלב 2 מתוך')).toBeVisible();
  await expect(app.getByRole('heading', { name: /בתיאבון/ })).toHaveCount(0);

  await go(app, '/recipe/seed-tahini');
  await expect(notesOf(app)).toHaveText('לטחינה: עוד לימון');
  await go(app, '/recipe/seed-shakshuka');
  await expect(app.getByText('לטחינה: עוד לימון')).toHaveCount(0);
});

test('מספר המנות שבחרה נשאר גם אחרי שהאפליקציה נסגרה באמצע הבישול', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'כפול' }).click();
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await next(app).click();
  await expect(app.getByRole('list', { name: 'מה צריך בשלב הזה' })).toContainText('8 שיני שום');
  await go(app, '/');
  await app.reload();
  await app.getByRole('button', { name: /ממשיכים לבשל, שלב 2/ }).click();
  await expect(app.getByRole('list', { name: 'מה צריך בשלב הזה' })).toContainText('8 שיני שום');
});

test('עריכה ישנה שחיכתה לא דורסת הערה חדשה יותר', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'עריכה' }).click();
  await app.getByLabel('מצרך 1', { exact: true }).fill('5 כפות שמן זית');
  await app.goBack();
  await expect(app.getByRole('button', { name: 'מתחילים לבשל' })).toBeVisible();
  await addNote(app, 'חדש: פחות מלח');
  await app.getByRole('button', { name: 'סיימתי' }).click();
  await expect(notesOf(app)).toHaveText('חדש: פחות מלח');

  await app.getByRole('button', { name: 'עריכה' }).click();
  await expect(app.getByText('אלה שינויים שהתחלת')).toBeVisible();
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await expect(notesOf(app)).toHaveText('חדש: פחות מלח');
  await expect(app.getByText('כפות שמן זית')).toContainText('5');
});

test('אחרי "לחזור למתכון כמו שהיה" מה שנכתב שוב נשמר מעצמו', async ({ app }) => {
  const name = app.getByLabel('איך קוראים למתכון?');
  await go(app, '/recipe/seed-shakshuka/edit');
  await name.fill('שם ראשון');
  await draftSaved(app, 'שם ראשון');
  await app.reload();
  await app.getByRole('button', { name: 'לחזור למתכון כמו שהיה' }).click();
  await expect(name).toHaveValue('שקשוקה של שישי בבוקר');
  await name.fill('שם שני');
  await draftSaved(app, 'שם שני');
  await app.reload();
  await expect(name).toHaveValue('שם שני');
});

test('הודעה עם ברכה ומצרכים בשורה אחת נכנסת למתכון', async ({ app }) => {
  await go(app, '/add');
  await app.getByRole('button', { name: /שלחו לי מתכון/ }).click();
  await app.getByRole('textbox').fill('הנה המתכון: 2 כוסות קמח, 3 ביצים, כוס סוכר, חצי כוס שמן');
  await app.getByRole('button', { name: 'להמשיך' }).click();
  await expect(app.getByLabel('מצרך 1', { exact: true })).toHaveValue('2 כוסות קמח');
  await expect(app.getByLabel('מצרך 4', { exact: true })).toHaveValue('חצי כוס שמן');
});

test('הודעה בלי מתכון נשארת בתיבה, ולא נפתח טופס ריק', async ({ app }) => {
  await go(app, '/add');
  await app.getByRole('button', { name: /שלחו לי מתכון/ }).click();
  const box = app.getByRole('textbox');
  await box.fill('היי אמא');
  await app.getByRole('button', { name: 'להמשיך' }).click();
  await expect(app.getByText('לא מצאתי כאן מתכון')).toBeVisible();
  await expect(box).toHaveValue('היי אמא');

  await box.fill('https://%%');
  await app.getByRole('button', { name: 'להמשיך' }).click();
  await expect(app.getByRole('heading', { name: 'זה לא קישור של אתר' })).toBeVisible();
});

test('שני זמנים באותו שלב הם שני טיימרים', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/edit');
  await app.getByLabel('שלב 1', { exact: true }).fill('לאפות 20 דקות, להפוך ולאפות עוד 40 דקות');
  await app.getByRole('button', { name: 'לשמור בספר' }).click();
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await app.getByRole('button', { name: 'טיימר ל-20 דקות' }).click();
  await app.getByRole('button', { name: 'טיימר ל-40 דקות' }).click();
  await expect(app.getByText('הטיימר פועל')).toHaveCount(2);
  // בבישול שורה אחת, עם מה שיצלצל ראשון. בלחיצה רואים את שניהם
  await expect(dock(app)).toHaveCount(1);
  await expect(dock(app)).toContainText(/(20:00|19:\d\d)/);
  await dock(app).click();
  const list = app.getByRole('dialog', { name: 'הטיימרים שלי' });
  await expect(list.locator('.timer')).toHaveCount(2);
  await expect(list).toContainText(/(40:00|39:\d\d)/);
});

test('הורדה מהספר כשההערה פתוחה: ההערה נשמרת, ו"להחזיר" נשאר על המסך', async ({ app }) => {
  await go(app, '/recipe/seed-tahini');
  await addNote(app, 'עוד לא לחצתי סיימתי');
  await app.getByRole('button', { name: 'להוציא מהספר' }).click();
  await app.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'המתכון יצא מהספר' })).toBeVisible();
  await app.waitForTimeout(1200);
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'המתכון חזר לספר' })).toBeVisible();
  await go(app, '/recipe/seed-tahini');
  await expect(notesOf(app)).toHaveText('עוד לא לחצתי סיימתי');
});

test('כשאי אפשר לשמור, לא מבטיחים שזה מחכה לה', async ({ app }) => {
  await go(app, '/add');
  await app.getByRole('button', { name: /לכתוב מתכון/ }).click();
  await app.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'drafts') throw new DOMException('full', 'QuotaExceededError');
      return put.apply(this, args as [unknown]);
    };
  });
  await app.getByLabel('איך קוראים למתכון?').fill('מרק');
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'לא הצלחתי לשמור' })).toBeVisible();
  await expect(app.getByLabel('איך קוראים למתכון?')).toHaveValue('מרק');
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(app.getByRole('heading', { name: 'מתכון חדש' })).toBeVisible();
});

test('רשימת הקניות פתוחה בשני חלונות: שום דבר לא נדרס', async ({ app, context, browserName }) => {
  const other = await context.newPage();
  await other.goto('/#/shopping');
  await go(app, '/shopping');
  for (const [page, item] of [[app, 'חלב'], [other, 'לחם']] as const) {
    await page.getByLabel('מה להוסיף לרשימה?').fill(item);
    await page.getByLabel('מה להוסיף לרשימה?').press('Enter');
    // ב-WebKit לוקח לשינוי כמה אלפיות שנייה להגיע לחלון השני. בשתי ידיים אי אפשר להספיק לפני זה
    if (browserName === 'webkit' && page === app) await expect(other.getByRole('checkbox')).toHaveCount(1);
  }
  for (const page of [app, other]) await expect(page.getByRole('checkbox')).toHaveCount(2);
});

test('חלון שנפתח רואה מצרך שנוסף בחלון אחר בדיוק באותו רגע, ולא דורס אותו', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mk:welcomed', '2');
    // החלון הזה כבר קרא את הרשימה, ועוד לא סיים להיפתח. ואז החלון השני מוסיף חלב
    const read = Storage.prototype.getItem;
    let added = false;
    Storage.prototype.getItem = function (key) {
      const value = read.call(this, key);
      if (key === 'mk:shopping' && !added) {
        added = true;
        localStorage.setItem(key, JSON.stringify([{ name: 'חלב' }]));
      }
      return value;
    };
  });
  await page.goto('/#/shopping');
  await expect(page.getByRole('checkbox', { name: 'חלב' })).toBeVisible();
  await page.getByLabel('מה להוסיף לרשימה?').fill('לחם');
  await page.getByLabel('מה להוסיף לרשימה?').press('Enter');
  await expect(page.getByRole('checkbox')).toHaveCount(2);
});

/** חלון אחר שינה את הרשימה, וההודעה על זה לא הגיעה לכאן: כתיבה מתוך אותו חלון לא שולחת הודעה לעצמו */
const changedElsewhere = (page: Page, list: { id: string; name: string; checked?: boolean }[]) => page.evaluate((text) => localStorage.setItem('mk:shopping', text), JSON.stringify(list));

test('חזרה לחלון שהיה ברקע מראה מה שנוסף לרשימה בינתיים', async ({ app }) => {
  await go(app, '/shopping');
  await changedElsewhere(app, [{ id: 'a', name: 'חלב' }]);
  await app.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(app.getByRole('checkbox', { name: 'חלב' })).toBeVisible();
});

test('מצרך שכבר סומן בחלון אחר לא חוזר ללא מסומן כשמסמנים אותו גם כאן', async ({ app }) => {
  await go(app, '/shopping');
  await app.getByLabel('מה להוסיף לרשימה?').fill('חלב');
  await app.getByLabel('מה להוסיף לרשימה?').press('Enter');
  const milk = app.getByRole('checkbox', { name: 'חלב' });
  await expect(milk).not.toBeChecked();
  await app.evaluate(() => localStorage.setItem('mk:shopping', JSON.stringify(JSON.parse(localStorage.getItem('mk:shopping')!).map((i: object) => ({ ...i, checked: true })))));
  await app.locator('.ing').click();
  await expect(milk).toBeChecked();
});

test('תקלה במסך אחד: הסבר רגוע ודרך חזרה, ולא דף ריק', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.goto('/#/shopping');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    Intl.DateTimeFormat = class {
      constructor() {
        throw new Error('תקלה מכוונת');
      }
    } as unknown as typeof Intl.DateTimeFormat;
    location.hash = '/';
  });
  await expect(page.getByRole('alert')).toContainText('המתכונים שלך שמורים');
  await page.getByRole('button', { name: 'לפתוח את הספר' }).click();
  await expect(page.locator('.recipe-card').first()).toBeVisible();
});

test('הקוד לא נטען (טלפון ישן או הורדה שנקטעה): יש הסבר, ולא דף ריק', async ({ page }) => {
  test.setTimeout(25_000);
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('.boot')).toHaveCSS('opacity', '1', { timeout: 12_000 });
});

test('באמצע הבישול חזרה ל"כמו במתכון": גם אחרי סגירה הכמויות לא חוזרות לכפולות', async ({ app }) => {
  const oil = app.locator('.ingredients .ing-text').first();
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'כפול' }).click();
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await next(app).click();
  await app.getByRole('button', { name: 'יציאה' }).click();
  await expect(oil).toHaveText('6 כפות שמן זית');
  await app.getByRole('button', { name: 'כמו במתכון' }).click();
  await expect(oil).toHaveText('3 כפות שמן זית');
  await app.reload();
  await expect(oil).toHaveText('3 כפות שמן זית');
});

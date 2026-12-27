import { test as base, expect, type Page } from '@playwright/test';

/** האפליקציה עלתה והספר נפתח. ב-index.html יש כותרת גם לפני זה, למקרה שהיא לא עולה, ולכן מחכים לכותרת שלה */
export const opened = (page: Page) => expect(page.locator('main.app').getByRole('heading', { level: 1 })).toBeVisible();

/** משהו שהאפליקציה ניסתה לטעון, והכותרות ב-public/_headers חסמו */
export const isBlocked = (text: string) => /Content.Security.Policy/i.test(text);

/** פותח את האפליקציה אחרי קבלת הפנים, ונכשל על כל שגיאה בקוד של הדף ועל כל דבר שנחסם */
export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => isBlocked(m.text()) && errors.push(m.text()));
    // לספארי במק יש שיתוף אמיתי, והוא פותח חלון שאין מי שיסגור. בדיקה שצריכה שיתוף נותנת לדף אחד משלה
    await page.addInitScript(() => {
      for (const name of ['share', 'canShare']) Object.defineProperty(navigator, name, { configurable: true, writable: true, value: undefined });
    });
    // בדף ריק, אחרי "חזרה" אל מחוץ לאפליקציה, אין זיכרון לכתוב אליו
    await page.addInitScript(() => location.protocol !== 'about:' && localStorage.setItem('mk:welcomed', '2'));
    await page.goto('/');
    await opened(page);
    await use(page);
    expect(errors).toEqual([]);
  },
});

export { expect };

/**
 * מעבר למסך לפי הכתובת שלו, למשל go(page, '/shopping').
 * חלון שנסגר ממש עכשיו עוד מסיים צעד אחורה (גם חיפוש פתוח הוא תחנה כזו, והוא יכול להישאר). באפליקציה navigate מחכה לו (lib/layers.ts), וכאן, כשכותבים את הכתובת ישר, מחכים בעצמנו.
 */
export async function go(page: Page, path: string) {
  await page.waitForFunction(() => ((history.state as { layers?: number } | null)?.layers ?? 0) <= document.querySelectorAll('[role=dialog], .home-searching').length);
  await page.evaluate((p) => {
    location.hash = p;
  }, path);
}

/** חלון שנסגר מוריד את התחנה שלו מההיסטוריה רגע אחר כך. מעבר, חזרה או רענון לפני זה היו מתנגשים בו */
export async function sheetGone(page: Page) {
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (history.state as { layers?: number } | null)?.layers ?? 0)).toBe(0);
}

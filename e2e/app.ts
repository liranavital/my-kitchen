import { test as base, expect, type Page } from '@playwright/test';

/** פותח את האפליקציה אחרי קבלת הפנים, ונכשל על כל שגיאה בקוד של הדף */
export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // בדף ריק, אחרי "חזרה" אל מחוץ לאפליקציה, אין זיכרון לכתוב אליו
    await page.addInitScript(() => location.protocol !== 'about:' && localStorage.setItem('mk:welcomed', '2'));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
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

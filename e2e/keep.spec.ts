import type { Page } from '@playwright/test';
import type { Recipe } from '../src/types';
import { expect, test } from './app';
import { fillBook, inBook, stored } from './phone';

/**
 * לחיצות אקראיות, הקלדה, מחיקה, חזרה ורענון, על ספר שיש בו מתכונים שלה.
 * לא חשוב מה קרה באמצע: כל מילה שהיא כתבה נמצאת בסוף בספר, בגרסה קודמת, או בין המתכונים שיצאו.
 */
const STEPS = 90;
const TYPED = ['', '', 'חדש', '5', 'כוס מים'];
const mine = [0, 1, 2].map((i) => ({
  id: `own-${i}`,
  title: `מתכון שלי ${i}א`,
  ingredients: [`2 כוסות מצרך ${i}ב`, '3 ביצים'],
  steps: [`מערבבים 10 דקות ${i}ג`],
  notes: `הסוד הוא ${i}ד`,
  categories: ['mains' as const],
  servings: 4,
  createdAt: 1,
  updatedAt: 1,
}));
const words = mine.flatMap((r, i) => ['א', 'ב', 'ג', 'ד'].map((letter) => ({ id: r.id, word: `${i}${letter}` })));

/** לוחץ על משהו שרואים. כשחלון פתוח, רק בתוכו */
const tapSomething = (page: Page, at: number) =>
  page.evaluate((x) => {
    const top = document.querySelector('[role=dialog]') ?? document;
    const seen = [...top.querySelectorAll<HTMLElement>('button:not(:disabled), a[href^="#"], label.ing, summary')].filter((e) => e.offsetWidth > 0 && !e.closest('[inert]'));
    seen[Math.floor(x * seen.length)]?.click();
  }, at);

/** "חזרה" מהמסך הראשון יוצאת מהאפליקציה, והדף נסגר תוך כדי הצעד. כל תקלה אחרת מפילה את הבדיקה */
const leaving = (e: Error) => {
  if (!e.message.includes('context was destroyed')) throw e;
};

for (const seed of [3, 11, 58]) {
  test(`שימוש אקראי לא מאבד שום מילה שלה (${seed})`, async ({ app }) => {
    test.setTimeout(90_000);
    let s = seed;
    const random = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
    await app.addInitScript(() => {
      window.print = () => undefined;
      window.open = () => null;
      Object.defineProperty(navigator, 'share', { value: undefined });
    });
    await fillBook(app, mine as Recipe[]);
    await app.reload();
    await expect(app.locator('.recipe-card').first()).toBeVisible();

    for (let i = 0; i < STEPS; i++) {
      const dice = random();
      if (dice < 0.12) await app.evaluate((h) => void (location.hash = h), `/recipe/${pick(mine).id}${pick(['', '/edit', '/edit', '/cook'])}`);
      else if (dice < 0.18) await app.evaluate(() => history.length > 2 && history.back()).catch(leaving);
      else if (dice < 0.21) {
        // חלון שנסגר באותו רגע חוזר צעד אחורה, והדפדפן מבטל את הרענון. מרעננים שוב, כמו שהיא הייתה עושה
        await app.reload().catch((e: Error) => (e.message.includes('ERR_ABORTED') ? app.reload() : Promise.reject(e)));
      } else if (dice < 0.36) {
        const fields = app.locator('textarea:visible, input:visible:not([type=file], [type=checkbox], [type=radio])');
        const count = await fields.count();
        if (count) await fields.nth(Math.floor(random() * count)).fill(pick(TYPED), { timeout: 500 }).catch(() => undefined); // השדה נעלם באמצע
      } else await tapSomething(app, random()).catch(leaving);
      await app.waitForTimeout(40);
      if (!app.url().startsWith('http://localhost')) await app.goto('/');
    }

    const out = JSON.stringify(await stored(app, 'trash'));
    for (const { id, word } of words) expect(JSON.stringify(await inBook(app, id)) + out, `${word} של ${id}`).toContain(word);
  });
}

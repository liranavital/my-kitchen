import type { Locator, Page } from '@playwright/test';
import { expect, go, test } from './app';

/** מקלדת וקורא מסך: מי שלא רואה טוב, או משתמשת במקלדת של הטאבלט, מגיעה לכל דבר ולא הולכת לאיבוד */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first();
const SHAKSHUKA = '/recipe/seed-shakshuka';

const SHEETS: [name: string, path: string, opener: (p: Page) => Locator][] = [
  ['לשלוח', SHAKSHUKA, (p) => button(p, 'לשלוח')],
  ['לקניות', SHAKSHUKA, (p) => button(p, 'לקניות')],
  ['להוציא מהספר', SHAKSHUKA, (p) => button(p, 'להוציא מהספר')],
  ['מצרכים בבישול', `${SHAKSHUKA}/cook`, (p) => button(p, 'מצרכים')],
  ['טיימר בבישול', `${SHAKSHUKA}/cook`, (p) => p.locator('.cook-tools').getByRole('button', { name: 'טיימר' })],
  ['קישור או הודעה', '/add', (p) => button(p, /יש לי קישור או הודעה/)],
  ['רעיונות', '/add', (p) => button(p, /לחפש רעיון/)],
  ['להחזיר מתוך עותק', '/settings', (p) => button(p, 'להחזיר מתוך עותק')],
];

test('כל גיליון: המיקוד נכנס אליו, נשאר בו, Escape סוגר, והמיקוד חוזר לכפתור שפתח', async ({ app }) => {
  const inside = () => app.evaluate(() => !!document.activeElement?.closest('[role=dialog]') || document.activeElement === document.body);
  for (const [name, path, find] of SHEETS)
    await test.step(name, async () => {
      await go(app, path);
      const opener = find(app);
      await opener.focus();
      await app.keyboard.press('Enter');
      const dialog = app.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleName(/.+/);
      expect(await app.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), name).toBe(true);
      for (let i = 0; i < 12; i++) {
        await app.keyboard.press('Tab');
        expect(await inside(), `${name}, אחרי ${i + 1} לחיצות Tab`).toBe(true);
      }
      await app.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
    });
});

test('"הזמן נגמר" תופס את המיקוד, ולא נותן לצאת ממנו לכפתורים שמאחוריו', async ({ app }) => {
  await go(app, '/');
  await app.evaluate(() => localStorage.setItem('mk:timers', JSON.stringify([{ id: 'a', label: 'שלב 1', total: 60, endAt: Date.now() - 1000, pausedRemaining: null }])));
  await app.reload();
  const stop = app.getByRole('button', { name: 'לעצור את הצלצול' });
  await expect(stop).toBeFocused();
  for (let i = 0; i < 6; i++) {
    await app.keyboard.press('Tab');
    expect(await app.evaluate(() => !!document.activeElement?.closest('[role=alertdialog]') || document.activeElement === document.body)).toBe(true);
  }
  await stop.click();
  await button(app, 'הגדרות').click();
  await expect(app.getByRole('heading', { level: 1, name: 'הגדרות' })).toBeVisible();
});

test('הזמן נגמר כשגיליון פתוח: אחרי שעוצרים, הגיליון עדיין עובד', async ({ app }) => {
  await go(app, `${SHAKSHUKA}/cook`);
  await app.clock.install();
  await button(app, 'טיימר ל-5 דקות').click();
  await button(app, 'מצרכים').click();
  await expect(app.getByRole('dialog')).toBeVisible();
  await app.clock.fastForward('05:01');
  await button(app, 'לעצור את הצלצול').click();
  await expect(app.getByRole('alertdialog')).toHaveCount(0);
  await app.getByRole('dialog').getByRole('checkbox').first().check();
  await button(app, 'סגירה').click();
  await app.clock.runFor(300);
  await expect(app.getByRole('dialog')).toHaveCount(0);
  await button(app, 'הבא').click();
  await expect(app.getByText('שלב 2 מתוך')).toBeVisible();
});

test('בכל מסך: כותרת ראשית אחת, בלי דילוג בין רמות, ולכל תמונה יש תיאור או סימון שהיא קישוט', async ({ app }) => {
  for (const path of ['/', '/category/desserts', '/what', '/add', '/shopping', '/settings', SHAKSHUKA, `${SHAKSHUKA}/edit`, '/new/a11y', '/recipe/nope', '/import/abc'])
    await test.step(path, async () => {
      await go(app, path);
      await expect(app.locator('h1').first()).toBeVisible();
      const levels = await app.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4')].filter((h) => h.checkVisibility()).map((h) => Number(h.tagName[1])));
      expect.soft(levels.filter((l) => l === 1), path).toEqual([1]);
      expect.soft(levels.filter((l, i) => i > 0 && l > levels[i - 1] + 1), `${path}: ${levels}`).toEqual([]);
      expect.soft(await app.locator('img:not([alt])').count(), path).toBe(0);
    });
  await expect(app.locator('html')).toHaveAttribute('lang', 'he');
  await expect(app.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('רואים איפה המיקוד בכל כפתור ושדה', async ({ app }) => {
  for (const path of ['/', '/what', '/shopping', '/settings', SHAKSHUKA, `${SHAKSHUKA}/cook`, `${SHAKSHUKA}/edit`])
    await test.step(path, async () => {
      await go(app, path);
      await expect(app.locator('h1, .cook-text').first()).toBeVisible();
      for (let i = 0; i < 14; i++) {
        await app.keyboard.press('Tab');
        const hidden = await app.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          // תיבת סימון נסתרת: הסימון מופיע על השורה שלה. שדה בתוך מסגרת: על המסגרת
          const seen = [el, el.parentElement!, ...(el.parentElement?.children ?? [])].some((e) => {
            const s = getComputedStyle(e);
            return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
          });
          return seen ? null : `${el.tagName} ${el.className} ${(el.textContent || el.getAttribute('aria-label')) ?? ''}`.slice(0, 80);
        });
        expect.soft(hidden, path).toBeNull();
      }
    });
});

test('הודעות קצרות נקראות בקול: האזור קיים עוד לפני ההודעה', async ({ app }) => {
  const live = app.locator('.toast');
  await expect(live).toHaveAttribute('role', 'status');
  await expect(live).toHaveAttribute('aria-live', 'polite');
  await go(app, '/shopping');
  await app.getByLabel('מה להוסיף לרשימה?').fill('חלב');
  await app.keyboard.press('Enter');
  await button(app, 'לנקות את כל הרשימה').click();
  await expect(live).toContainText('דבר אחד יצא מהרשימה');
});

test('מי שביקשה פחות תנועה לא מקבלת תנועה, גם לא כשחוגגים', async ({ app }) => {
  const moving = () => app.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 50).map((a) => (a as CSSAnimation).animationName ?? 'transition'));
  for (const path of ['/', SHAKSHUKA, `${SHAKSHUKA}/cook`, '/settings']) {
    await go(app, path);
    await expect(app.locator('h1, .cook-text').first()).toBeVisible();
    expect.soft(await moving(), path).toEqual([]);
  }
  await go(app, '/new/party');
  await app.getByLabel('איך קוראים למתכון?').fill('הראשון שלי');
  await button(app, 'לשמור בספר').click();
  await expect(app.getByText('המתכון הראשון שלך בספר')).toBeVisible();
  expect(await moving()).toEqual([]);
  await expect(app.locator('.celebrate-canvas')).toHaveCount(0);
});

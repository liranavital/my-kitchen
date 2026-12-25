import type { Page } from '@playwright/test';
import { expect, go, test } from './app';
import { auditScreen } from './audit';

const SCREENS: [string, string][] = [
  ['בית', '/'],
  ['קטגוריה', '/category/desserts'],
  ['אהובים', '/category/favorites'],
  ['מה לבשל', '/what'],
  ['הוספה', '/add'],
  ['קניות', '/shopping'],
  ['הגדרות', '/settings'],
  ['מתכון', '/recipe/seed-shakshuka'],
  ['בישול', '/recipe/seed-shakshuka/cook'],
  ['עריכה', '/recipe/seed-shakshuka/edit'],
  ['מתכון חדש', '/new/layout'],
  ['מתכון שלא קיים', '/recipe/nope'],
];
const LOOKS = [
  { name: 'רגיל', width: 390, size: 'normal', scheme: 'light' },
  { name: 'גדול מאוד, מסך צר', width: 320, size: 'xlarge', scheme: 'light' },
  { name: 'גדול, כהה', width: 390, size: 'large', scheme: 'dark' },
] as const;

for (const look of LOOKS) {
  test(`כל המסכים קריאים ונוחים ללחיצה: ${look.name}`, async ({ app }) => {
    test.setTimeout(90_000);
    await app.setViewportSize({ width: look.width, height: 844 });
    await app.emulateMedia({ colorScheme: look.scheme, reducedMotion: 'reduce' });
    await app.evaluate((size) => localStorage.setItem('mk:textSize', size), look.size);
    await app.reload();
    for (const [name, path] of SCREENS) {
      await test.step(name, async () => {
        await go(app, path);
        await expect(app.locator('h1, .cook-text').first()).toBeVisible();
        await app.evaluate(() => document.fonts.ready.then(() => undefined));
        expect.soft(await auditScreen(app), name).toEqual([]);
      });
    }
  });
}

test('הבדיקה עצמה מוצאת בעיות', async ({ app }) => {
  await app.evaluate(() => {
    document.querySelector('main')!.insertAdjacentHTML(
      'afterbegin',
      `<p style="color:#bbb;background:#fff">חיוור</p><p style="font-size:11px">זעיר</p><button style="width:20px;height:20px;padding:0"></button><div style="width:900px">רחב</div>`,
    );
  });
  const found = (await auditScreen(app)).join('\n');
  for (const kind of ['ניגודיות', 'טקסט קטן', 'קטן ללחיצה', 'אין שם לקורא מסך', 'גלילה לרוחב']) expect(found).toContain(kind);
});

/** מה שחשוב חייב להיות על המסך בלי לגלול */
const seenWhole = async (page: Page, name: string | RegExp) => {
  const button = page.getByRole('button', { name }).first();
  await expect(button).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(button).toBeInViewport({ ratio: 1 });
};

test('קבלת הפנים: הכפתור הראשי על המסך גם בטלפון נמוך', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height, size] of [[390, 664, 'normal'], [390, 664, 'xlarge'], [360, 640, 'xlarge'], [320, 568, 'normal']] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate((s) => localStorage.setItem('mk:textSize', s), size);
    await page.reload();
    await seenWhole(page, 'לספר המתכונים');
  }
});

test('הבית: ארבעה סוגים בכל שורה, גם באותיות גדולות', async ({ app }) => {
  for (const [width, size, rows] of [[390, 'normal', 2], [390, 'xlarge', 2], [360, 'xlarge', 2], [820, 'normal', 1]] as const) {
    await app.setViewportSize({ width, height: 844 });
    await app.evaluate((s) => localStorage.setItem('mk:textSize', s), size);
    await app.reload();
    await expect(app.locator('.tile')).toHaveCount(8);
    const tops = await app.locator('.tile').evaluateAll((tiles) => tiles.map((t) => Math.round(t.getBoundingClientRect().top)));
    expect(new Set(tops).size, `${width} ${size}`).toBe(rows);
  }
});

test('בישול: הטיימר של השלב נראה בלי לגלול, גם כשהשלב ארוך', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  for (const step of ['שלב 2', 'שלב 3']) {
    await app.getByRole('button', { name: 'הבא' }).click();
    await expect(app.locator('.cook-count')).toContainText(step);
  }
  const [text, timer, foot] = await Promise.all(['.cook-text', '.cook-step .btn-gold', '.cook-foot'].map((s) => app.locator(s).first().boundingBox()));
  expect(timer!.y).toBeGreaterThan(text!.y);
  expect(timer!.y + timer!.height).toBeLessThanOrEqual(foot!.y);
});

test('עריכה: ההודעה לא מכסה את "חזרה"', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/edit');
  await app.getByRole('button', { name: /^להסיר: / }).first().click();
  const toast = app.locator('.toast.show');
  await expect(toast).toBeVisible();
  await app.waitForTimeout(400);
  const [message, back] = await Promise.all([toast.boundingBox(), app.getByRole('button', { name: 'חזרה' }).boundingBox()]);
  expect(message!.y).toBeGreaterThanOrEqual(back!.y + back!.height);
});

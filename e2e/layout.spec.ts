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

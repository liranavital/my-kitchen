import { expect, go, test } from './app';

/**
 * שאר הבדיקות רצות עם "פחות תנועה", כדי לא לחכות לאנימציות. אצלה התנועה דולקת,
 * והמעבר בין המסכים מצלם את הדף הישן ואת החדש. דפדפן שנופל על זה סוגר לה את האפליקציה.
 */
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const SHAKSHUKA = '/recipe/seed-shakshuka';

test('עוברים בין כל המסכים עם האנימציות, והאפליקציה לא נופלת', async ({ app, browserName }) => {
  // ה-WebKit של Playwright ל-Windows נופל כאן. במק, שם הוא הכי קרוב לספארי, הבדיקה רצה ועוברת בכל PR
  test.skip(browserName === 'webkit' && process.platform === 'win32', 'WebKit ל-Windows נופל באנימציות. נבדק ב-CI, על מק');
  let crashed = false;
  app.on('crash', () => (crashed = true));
  for (const path of ['/category/soups', '/', '/what', '/add', '/new/moving', '/add', '/shopping', SHAKSHUKA, `${SHAKSHUKA}/edit`, SHAKSHUKA, '/settings', '/'])
    await test.step(path, async () => {
      await go(app, path);
      await expect(app.locator('main.app').locator('h1').first()).toBeVisible();
      // עד סוף התנועה, כולל זו של המסך הישן. לכוכבים ולעננים שבמסך הבית אין סוף, ולהם לא מחכים
      await app.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => undefined))));
      expect(crashed, `נפל במעבר אל ${path}`).toBe(false);
    });
});

test('מתכון נפתח מהכרטיס ונסגר בחזרה, עם התמונה שזזה בין המסכים', async ({ app }) => {
  await app.locator('.recipe-card').first().getByRole('button').first().click();
  await expect(app.getByRole('button', { name: 'מתחילים לבשל' })).toBeVisible();
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

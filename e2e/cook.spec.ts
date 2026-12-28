import { expect, go, test } from './app';

const COOK = '/recipe/seed-shakshuka/cook';

test('שלב אחרי שלב עד הסוף, והבישול נרשם פעם אחת', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await expect(app.locator('.cook-text')).toContainText('מחממים שמן זית');
  for (let i = 0; i < 5; i++) await app.getByRole('button', { name: 'הבא' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'שלב' })).toHaveText('שלב 6 מתוך 6');
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText(/בתיאבון/);
  // חוזרים אחורה ושוב מסיימים: עדיין פעם אחת
  await app.getByRole('button', { name: 'חזרה לשלב האחרון' }).click();
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  await app.getByRole('button', { name: 'חזרה למתכון' }).click();
  await expect(app.getByText('בישלת אותו פעם אחת')).toBeVisible();
});

test('בישול שנקטע ממשיך מאותו שלב, גם אחרי שהאפליקציה נסגרה', async ({ app }) => {
  await go(app, COOK);
  await app.getByRole('button', { name: 'הבא' }).click();
  await app.getByRole('button', { name: 'הבא' }).click();
  await go(app, '/');
  await app.evaluate(() => sessionStorage.clear());
  await app.reload();
  await app.getByRole('button', { name: /ממשיכים לבשל, שלב 3/ }).click();
  await expect(app.getByRole('status').filter({ hasText: 'שלב' })).toHaveText('שלב 3 מתוך 6');
});

test('הכמויות של השלב מחושבות לפי מספר המנות שנבחר', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'כפול' }).click();
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await expect(app.getByRole('list', { name: 'מה צריך בשלב הזה' })).toContainText('6 כפות שמן זית');
  await app.getByRole('button', { name: 'מצרכים' }).click();
  await expect(app.getByRole('dialog', { name: 'מצרכים ל-8 מנות' })).toContainText('12 ביצים');
});

test('טיימר של שלב רץ בכל מסך, מצלצל, וממשיך גם אחרי סגירה של האפליקציה', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.clock.install({ time: new Date('2026-12-22T10:00:00+02:00') });
  await page.goto(`/#${COOK}`);
  await page.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  const dock = page.getByRole('region', { name: 'טיימרים' });
  await expect(dock).toContainText('שלב 1');
  await go(page, '/shopping');
  await page.clock.runFor(60_000);
  await expect(dock).toContainText(/[34]:\d\d/);

  await page.reload();
  await expect(dock).toContainText(/[34]:\d\d/);
  await page.clock.runFor(5 * 60_000);
  const alert = page.getByRole('alertdialog', { name: 'הזמן נגמר' });
  await expect(alert).toContainText('שקשוקה');
  await alert.getByRole('button', { name: 'לעצור את הצלצול' }).click();
  await expect(alert).toBeHidden();
  await expect(dock).toBeHidden();
});

test('המסך נשאר דלוק כל עוד מבשלים, ומשתחרר ביציאה', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mk:welcomed', '2');
    const w = window as unknown as { locks: number };
    w.locks = 0;
    const request = async () => {
      w.locks++;
      const sentinel = Object.assign(new EventTarget(), { released: false, release: async () => void (w.locks--, (sentinel.released = true)) });
      return sentinel;
    };
    Object.defineProperty(navigator, 'wakeLock', { value: { request } });
  });
  const locks = () => page.evaluate(() => (window as unknown as { locks: number }).locks);
  await page.goto(`/#${COOK}`);
  await expect.poll(locks).toBe(1);
  await expect(page.getByText('המסך יישאר דלוק עד הסוף.')).toBeVisible();
  await page.getByRole('button', { name: 'יציאה' }).click();
  await expect.poll(locks).toBe(0);
});

test('הצלצול אומר מה מוכן, ומחזיר לבישול בלחיצה אחת', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.clock.install({ time: new Date('2026-12-22T10:00:00+02:00') });
  await page.goto(`/#${COOK}`);
  await page.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  await go(page, '/shopping');
  await page.clock.fastForward(5 * 60_000);
  await page.clock.runFor(1000);
  const alert = page.getByRole('alertdialog', { name: 'הזמן נגמר' });
  await expect(alert).toContainText('מטגנים את הבצל 5 דקות');
  await alert.getByRole('button', { name: 'לחזור לבישול' }).click();
  await expect(alert).toBeHidden();
  await expect(page.getByText('שלב 1 מתוך')).toBeVisible();
});

test('הטיימר מציע את הזמן של השלב, ולא את הזמן של כל המתכון', async ({ app }) => {
  await go(app, COOK);
  await app.getByRole('button', { name: 'טיימר', exact: true }).click();
  await expect(app.getByRole('button', { name: '5 דקות, כמו בשלב הזה' })).toBeVisible();
  await expect(app.getByRole('button', { name: /כמו במתכון/ })).toHaveCount(0);
});

test('"להקריא" מקריא בלחיצה אחת, וממשיך בשלב הבא', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mk:welcomed', '2');
    const said: string[] = [];
    Object.assign(window, { said });
    // קול שרק רושם מה הוקרא. ל-WebKit של Playwright יש קול במק ואין ב-Windows, ולכן מחליפים אותו תמיד
    const voice = { cancel: () => undefined, getVoices: () => [], speaking: false, speak: (u: { text: string }) => void said.push(u.text) };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: voice });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { constructor(public text: string) {} } });
  });
  const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said);
  await page.goto(`/#${COOK}`);
  await page.getByRole('button', { name: 'להקריא' }).click();
  expect(await said()).toHaveLength(1);
  await page.getByRole('button', { name: 'הבא' }).click();
  await expect.poll(said).toHaveLength(2);
  await page.getByRole('button', { name: 'להפסיק' }).click();
  await page.getByRole('button', { name: 'הבא' }).click();
  expect(await said()).toHaveLength(2);
});

test('בסוף הבישול מצלמים את מה שיצא, והתמונה נשארת במתכון', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  for (let i = 0; i < 5; i++) await app.getByRole('button', { name: 'הבא' }).click();
  await app.getByRole('button', { name: 'סיימתי' }).click();
  const chooser = app.waitForEvent('filechooser');
  await app.getByRole('button', { name: 'לצלם את מה שיצא' }).click();
  await (await chooser).setFiles('public/icon-192.png');
  await expect(app.locator('.finish-plate img')).toHaveAttribute('src', /^data:image/);
  await expect(app.getByRole('button', { name: 'לצלם את מה שיצא' })).toHaveCount(0);
  await app.reload();
  await go(app, '/recipe/seed-shakshuka');
  await expect(app.locator('img.recipe-hero')).toHaveAttribute('src', /^data:image/);
});

test('מספר המנות והסימונים נשמרים מהקנייה ועד הבישול', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'כפול' }).click();
  await expect(app.getByText('הכמויות כאן ל-8 מנות. במתכון כתוב 4.')).toBeVisible();
  await app.locator('.ingredients .ing').first().click();
  await app.evaluate(() => sessionStorage.clear());
  await app.reload();
  await expect(app.getByText('הכמויות כאן ל-8 מנות')).toBeVisible();
  await expect(app.locator('.ingredients .ing input').first()).toBeChecked();
  // אותם סימונים גם במסך הבישול
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'שלב' })).toHaveText('שלב 1 מתוך 6 · 8 מנות');
  await app.getByRole('button', { name: 'מצרכים' }).click();
  await expect(app.getByRole('dialog').locator('.ing input').first()).toBeChecked();
  await app.getByRole('dialog').getByRole('button', { name: 'סגירה' }).click();
  // ובסוף הבישול הכול חוזר להתחלה
  for (let i = 0; i < 5; i++) await app.getByRole('button', { name: 'הבא' }).click();
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  await app.reload();
  await go(app, '/recipe/seed-shakshuka');
  await expect(app.locator('.ingredients .ing input').first()).not.toBeChecked();
  await expect(app.getByText('הכמויות כאן ל-')).toBeHidden();
});

test('סיימה לבשל כמות כפולה: המתכון חוזר מיד לכמויות שלו, גם בלי לסגור את האפליקציה', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'כפול' }).click();
  await app.getByRole('button', { name: 'מתחילים לבשל' }).click();
  for (let i = 0; i < 5; i++) await app.getByRole('button', { name: 'הבא' }).click();
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  // חזרה לשלב האחרון עוד צריכה את הכמויות שלפיהן בישלה
  await app.getByRole('button', { name: 'חזרה לשלב האחרון' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'שלב' })).toContainText('8 מנות');
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  await app.getByRole('button', { name: 'חזרה למתכון' }).click();
  await expect(app.locator('.recipe-meta')).toContainText('4 מנות');
  await expect(app.getByText('הכמויות כאן ל-')).toHaveCount(0);
});

test('שני טיימרים: גם השני מצלצל, גם כשאף אחת לא עצרה את הראשון', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mk:welcomed', '2');
    // הצלצול עצמו: סופרים כמה פעמים הטלפון רטט
    const w = window as unknown as { rings: number };
    w.rings = 0;
    navigator.vibrate = () => !!++w.rings;
  });
  const rings = () => page.evaluate(() => (window as unknown as { rings: number }).rings);
  await page.clock.install({ time: new Date('2026-12-22T10:00:00+02:00') });
  await page.goto(`/#${COOK}`);
  const extra = async (minutes: string) => {
    await page.getByRole('button', { name: 'טיימר', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: minutes, exact: true }).click();
    await page.clock.runFor(1000);
  };
  await extra('10 דקות');
  await extra('15 דקות');
  await page.clock.fastForward(10 * 60_000);
  await page.clock.runFor(5000);
  expect(await rings()).toBeGreaterThan(1);
  // אף אחת לא לחצה. אחרי דקה וחצי הראשון נרגע
  await page.clock.fastForward(100_000);
  const quiet = await rings();
  await page.clock.runFor(5000);
  expect(await rings()).toBe(quiet);
  await page.clock.fastForward(200_000);
  await page.clock.runFor(5000);
  expect(await rings()).toBeGreaterThan(quiet + 1);
});

test('טיימר שנעצר בטעות חוזר, והזמן שלו לא נעצר', async ({ app }) => {
  await go(app, COOK);
  await app.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  await expect(app.getByText('משאירים את הספר פתוח')).toBeVisible();
  const dock = app.getByRole('region', { name: 'טיימרים' });
  await dock.getByRole('button').click();
  await app.getByRole('button', { name: 'לא צריך יותר את הטיימר' }).click();
  await expect(dock).toBeHidden();
  await app.getByRole('button', { name: 'להחזיר' }).click();
  await expect(dock).toContainText(/4:\d\d/);
});

test('לחיצה כפולה על "הבא" לא מדלגת על שלב', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  await expect(app.locator('.cook-count')).toContainText('שלב 1');
  // שתי נגיעות של ממש, בלי להמתין שהכפתור יתפנה
  const box = (await app.getByRole('button', { name: 'הבא' }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await app.waitForTimeout(500);
  await app.mouse.click(x, y);
  await app.waitForTimeout(120);
  await app.mouse.click(x, y);
  await app.waitForTimeout(500);
  await expect(app.locator('.cook-count')).toContainText('שלב 2');
  await app.mouse.click(x, y);
  await expect(app.locator('.cook-count')).toContainText('שלב 3');
});

test('חזרה של הטלפון בזמן צלצול עוצרת את הצלצול, ונשארת באותו מסך', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.goto('/#/recipe/seed-shakshuka/cook');
  await page.getByRole('button', { name: 'טיימר', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: '10 דקות', exact: true }).click();
  await page.clock.fastForward(10 * 60_000);
  await page.clock.runFor(2000);
  const alert = page.getByRole('alertdialog', { name: 'הזמן נגמר' });
  await expect(alert).toBeVisible();
  await page.goBack();
  await expect(alert).toBeHidden();
  await expect(page.locator('.cook-text')).toBeVisible();
});

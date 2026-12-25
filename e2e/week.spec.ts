import { expect, go, sheetGone, test } from './app';

/** מה שנמצא כשהשתמשו באפליקציה שבוע שלם, כמו שאמא תשתמש: שני סירים, אורחים, הדפסה, וטלפון קטן עם אותיות גדולות */

const SOUP = '/recipe/seed-chicken-soup';
const SHAKSHUKA = '/recipe/seed-shakshuka';

test('שני סירים: "חזרה למתכון" מחזירה למתכון שסיימה, ולא לבישול של השני', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.clock.install({ time: new Date('2026-12-22T10:00:00+02:00') });
  await page.goto(`/#${SHAKSHUKA}/cook`);
  await page.getByRole('button', { name: 'טיימר ל-5 דקות' }).click();
  await go(page, SOUP);
  const soup = await page.getByRole('heading', { level: 1 }).innerText();
  await page.getByRole('button', { name: 'מתחילים לבשל' }).click();
  await page.clock.fastForward(5 * 60_000);
  await page.clock.runFor(1000);

  // בזמן שמבשלים מרק, הכפתור אומר לאיזה מאכל הוא עובר
  const alert = page.getByRole('alertdialog', { name: 'הזמן נגמר' });
  await expect(alert).toContainText('עברו 5 דקות');
  await alert.getByRole('button', { name: /^לעבור אל שקשוקה/ }).click();
  await expect(page.getByText('שלב 1 מתוך')).toBeVisible();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'יציאה' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('שקשוקה');
  await expect(page.getByRole('button', { name: /ממשיכים משלב|מתחילים לבשל/ })).toBeVisible();
  // וחזרה של הטלפון עדיין מביאה לסיר השני
  await page.goBack();
  await expect(page.getByText('שלב 1 מתוך')).toBeVisible();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'יציאה' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(soup);
});

test('נכנסה לבישול מהמסך הראשי: גם אז "חזרה למתכון" מגיעה למתכון, ומשם הביתה', async ({ app }) => {
  await go(app, `${SHAKSHUKA}/cook`);
  await app.getByRole('button', { name: 'הבא' }).click();
  await expect(app.getByText('שלב 2 מתוך')).toBeVisible();
  await go(app, '/');
  await app.reload();
  await app.getByRole('button', { name: /ממשיכים לבשל/ }).click();
  await expect(app.getByText('שלב 2 מתוך')).toBeVisible();
  while (await app.getByRole('button', { name: 'הבא' }).isVisible()) {
    await app.getByRole('button', { name: 'הבא' }).click();
    await app.waitForTimeout(400);
  }
  await app.getByRole('button', { name: 'סיימתי!' }).click();
  await app.getByRole('button', { name: 'חזרה למתכון' }).click();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('שקשוקה');
  await app.getByRole('button', { name: 'חזרה', exact: true }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('רשימת הטיימרים הייתה פתוחה כשהכול צלצל: היא לא קופצת עם הטיימר הבא', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.clock.install({ time: new Date('2026-12-22T10:00:00+02:00') });
  await page.goto(`/#${SOUP}/cook`);
  const start = async (minutes: string) => {
    await page.getByRole('button', { name: 'טיימר', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: minutes, exact: true }).click();
    await page.clock.runFor(500);
    await sheetGone(page);
  };
  await start('20 דקות');
  await start('30 דקות');
  await page.getByRole('region', { name: 'טיימרים' }).getByRole('button').click();
  await expect(page.getByRole('dialog', { name: 'הטיימרים שלי' })).toBeVisible();
  await page.clock.fastForward(31 * 60_000);
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'לעצור את הצלצול' }).click();
  await page.clock.runFor(500);
  await start('10 דקות');
  await expect(page.getByRole('region', { name: 'טיימרים' })).toContainText(/(10:00|9:\d\d)/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test.describe('טלפון קטן, אותיות הכי גדולות', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('שני טיימרים תופסים שורה אחת בבישול, ולשלב שנחתך יש "יש עוד למטה"', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('mk:welcomed', '2');
      localStorage.setItem('mk:textSize', 'xlarge');
    });
    await page.goto(`/#${SOUP}/cook`);
    for (const minutes of ['20 דקות', '30 דקות']) {
      await page.getByRole('button', { name: 'טיימר', exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: minutes, exact: true }).click();
      await sheetGone(page);
    }
    const dock = page.getByRole('region', { name: 'טיימרים' });
    await expect(dock.getByRole('button')).toHaveCount(1);
    await expect(dock).toContainText(/19:\d\d/);
    await expect(dock).toContainText('ועוד טיימר אחד');

    const end = page.locator('.cook-end');
    const more = page.getByRole('button', { name: 'יש עוד למטה' });
    let cut = 0;
    while (await page.getByRole('button', { name: 'הבא' }).isVisible()) {
      await page.waitForTimeout(450);
      const box = (await page.locator('.cook-step').boundingBox())!;
      const last = (await end.boundingBox())!;
      const hidden = last.y > box.y + box.height;
      await expect(more).toHaveCount(hidden ? 1 : 0);
      if (hidden) {
        cut++;
        for (let i = 0; i < 6 && (await more.isVisible()); i++) {
          await more.click();
          await page.waitForTimeout(500);
        }
        await expect(end).toBeInViewport();
      }
      await page.getByRole('button', { name: 'הבא' }).click();
    }
    expect(cut).toBeGreaterThan(0);

    await dock.getByRole('button').click();
    const list = page.getByRole('dialog', { name: 'הטיימרים שלי' });
    await list.getByRole('button', { name: /30 דקות/ }).click();
    await expect(page.getByRole('button', { name: 'לא צריך יותר את הטיימר' })).toBeVisible();
  });

  test('בקבלת הפנים רואים בלי לגלול גם את "כבר יש לי ספר"', async ({ page }) => {
    await page.goto('/');
    await page.getByText('גדול מאוד').click();
    await expect(page.getByRole('button', { name: 'לספר המתכונים' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: /כבר יש לי ספר/ })).toBeInViewport({ ratio: 1 });
  });
});

test('הדפסה: הצילום שלה בגודל של ציור, וההערות רק אם ביקשה', async ({ app }) => {
  await app.evaluate(() => (window.print = () => undefined));
  await go(app, `${SHAKSHUKA}/edit`);
  const png = await app.evaluate(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [1200, 800];
    c.getContext('2d')!.fillRect(0, 0, 1200, 800);
    return c.toDataURL('image/png').split(',')[1];
  });
  await app.locator('input[type=file]').first().setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(app.locator('.form-page img').first()).toBeVisible();
  await app.getByRole('button', { name: /לשמור/ }).last().click();
  await app.getByRole('button', { name: 'לשנות את ההערה' }).click();
  await app.getByRole('textbox', { name: 'ההערות שלי' }).fill('פחות מלח');
  await app.getByRole('button', { name: 'סיימתי' }).click();

  const print = async (withNotes: boolean) => {
    await app.getByRole('button', { name: 'לשלוח' }).click();
    if (withNotes) await app.getByText('לשלוח גם את ההערות שלי').click();
    await app.getByRole('button', { name: 'להדפיס' }).click();
    await sheetGone(app);
    await app.waitForTimeout(400);
    await app.emulateMedia({ media: 'print' });
    const seen = await app.getByText('פחות מלח').isVisible();
    const photo = (await app.locator('.recipe-hero').boundingBox())!;
    await app.emulateMedia({ media: 'screen' });
    return { seen, wide: photo.width > 200 };
  };
  expect(await print(false)).toEqual({ seen: false, wide: false });
  expect(await print(true)).toEqual({ seen: true, wide: false });
});

test('הוסיפה לקניות ביד: נאמר לה שזה ברשימה, גם כשהשורה מתחת לקצה המסך', async ({ app }) => {
  await go(app, '/shopping');
  await app.getByRole('textbox', { name: 'מה להוסיף לרשימה?' }).fill('נייר סופג');
  await app.getByRole('button', { name: 'להוסיף' }).click();
  await expect(app.getByRole('status').filter({ hasText: 'נייר סופג ברשימה' })).toBeVisible();
});

test('מצרך שעוד אין לו מתכון בספר: מוצאים אותו, ומקבלים רעיונות', async ({ app }) => {
  await go(app, '/what');
  await app.getByRole('button', { name: 'לפי מה שיש בבית' }).click();
  await app.getByRole('button', { name: 'עוד מצרכים' }).click();
  const sheet = app.getByRole('dialog', { name: 'מה יש בבית?' });
  await expect(sheet.getByRole('button', { name: 'חצילים', exact: true })).toHaveCount(0);
  await sheet.getByRole('searchbox').fill('חציל');
  await sheet.getByRole('button', { name: 'חצילים', exact: true }).click();
  await sheet.getByRole('button', { name: 'סיימתי לסמן' }).click();
  await expect(app.getByRole('heading', { name: 'רעיונות שעוד לא בספר' })).toBeVisible();
  await expect(app.locator('.rows li').first()).toContainText('חציל');

  // דג: לכל הרעיונות חסר הרבה, ועדיין לא אומרים לה "לא מצאתי"
  await app.getByRole('button', { name: 'להתחיל מחדש' }).click();
  await app.getByRole('button', { name: 'עוד מצרכים' }).click();
  await sheet.getByRole('searchbox').fill('דג');
  await sheet.getByRole('button', { name: 'דג', exact: true }).click();
  await sheet.getByRole('button', { name: 'סיימתי לסמן' }).click();
  await expect(app.locator('.rows li').first()).toContainText('דג');
});

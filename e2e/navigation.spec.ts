import { expect, go, sheetGone, test } from './app';

test('כל ארבע הלשוניות נפתחות בלחיצה אחת', async ({ app }) => {
  const tabs = app.getByRole('navigation', { name: 'ניווט ראשי' });
  for (const [tab, title] of [
    ['מה לבשל?', 'מה לבשל?'],
    ['הוספה', 'מתכון חדש'],
    ['קניות', 'קניות'],
    ['מתכונים', 'פרח'],
  ]) {
    await tabs.getByRole('button', { name: tab }).click();
    await expect(app.getByRole('heading', { level: 1 })).toContainText(title);
  }
});

test('מתכון נפתח מהרשימה, וחזרה מחזירה לאותו מקום ברשימה', async ({ app }) => {
  const last = app.locator('.recipe-card').last();
  await last.scrollIntoViewIfNeeded();
  const title = await last.locator('.card-title').innerText();
  const before = await app.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(100);
  await last.getByRole('button').first().click();
  await expect(app.getByRole('heading', { level: 1 }).first()).toContainText(title);
  await app.getByRole('button', { name: 'חזרה' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect.poll(() => app.evaluate(() => window.scrollY)).toBeCloseTo(before, -1);
});

test('חיפוש לפי מצרך מוצא מתכון, וניקוי מחזיר את הרשימה', async ({ app }) => {
  await app.getByRole('searchbox').fill('עגבניות');
  await expect(app.getByRole('status').filter({ hasText: 'מצאתי' })).toBeVisible();
  expect(await app.locator('.recipe-card').count()).toBeGreaterThan(0);
  await app.getByRole('button', { name: 'לנקות' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('חזרה של הטלפון סוגרת את החלון הפתוח, ולא מוציאה מהמסך', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'לקניות' }).click();
  await expect(app.getByRole('dialog')).toBeVisible();
  await app.goBack();
  await expect(app.getByRole('dialog')).toBeHidden();
  await expect(app).toHaveURL(/#\/recipe\/seed-shakshuka$/);
  // וחזרה נוספת כבר יוצאת מהמתכון
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('חלון שנסגר בכפתור לא משאיר אחריו חזרה מיותרת', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  for (const name of ['לקניות', 'לשלוח']) {
    await app.getByRole('button', { name, exact: true }).click();
    await app.getByRole('dialog').getByRole('button', { name: 'סגירה' }).click();
    await sheetGone(app);
  }
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('מעבר למסך אחר מתוך חלון, וחזרה ממנו', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  await app.getByRole('button', { name: /^טיימר ל/ }).first().click();
  await go(app, '/shopping');
  await app.getByRole('region', { name: 'טיימרים' }).getByRole('button').click();
  await app.getByRole('button', { name: 'לחזור לבישול' }).click();
  await expect(app.locator('.cook-text')).toBeVisible();
  await expect(app.getByRole('dialog')).toBeHidden();
  await app.goBack();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('קניות');
  // הוצאה מהספר מתוך חלון חוזרת לספר, וחזרה משם לא פותחת מתכון שכבר איננו
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'להוציא מהספר' }).click();
  await app.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(app).toHaveURL(/#\/$/);
  await app.goBack();
  await expect(app).toHaveURL(/#\/shopping$/);
});

test('רענון של הדף כשחלון פתוח', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka');
  await app.getByRole('button', { name: 'לקניות' }).click();
  await expect(app.getByRole('dialog')).toBeVisible();
  await app.reload();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('שקשוקה');
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('חזרה של הטלפון מלשונית מגיעה לספר, ולא יוצאת מהאפליקציה', async ({ app }) => {
  const tabs = app.getByRole('navigation', { name: 'ניווט ראשי' });
  const book = app.getByRole('heading', { name: 'כל המתכונים' });
  const stations = await app.evaluate(() => history.length);
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await tabs.getByRole('button', { name: 'מה לבשל?' }).click();
  await expect(app).toHaveURL(/#\/what$/);
  await app.goBack();
  await expect(book).toBeVisible();
  // ומי שחוזרת לספר בלשונית לא משאירה אחריה חזרות מיותרות
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await tabs.getByRole('button', { name: 'מתכונים' }).click();
  await expect(book).toBeVisible();
  await expect.poll(() => app.evaluate(() => (history.state as { d?: number } | null)?.d ?? 0)).toBe(0);
  expect(await app.evaluate(() => history.length)).toBeLessThanOrEqual(stations + 1);
});

test('חזרה של הטלפון סוגרת קודם את החיפוש. ממתכון חוזרים אל התוצאות', async ({ app }) => {
  const search = app.getByRole('searchbox');
  await search.fill('שקשוקה');
  await app.locator('.recipe-card').first().getByRole('button').first().click();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('שקשוקה');
  await app.goBack();
  await expect(search).toHaveValue('שקשוקה');
  await expect(app.locator('.recipe-card').first()).toBeVisible();
  await app.goBack();
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  await expect(search).toHaveValue('');
});

test('לחיצה כפולה מהירה על "מתכונים" מגיעה לספר, ולא יוצאת מהאפליקציה', async ({ app }) => {
  const tabs = app.getByRole('navigation', { name: 'ניווט ראשי' });
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await expect(app).toHaveURL(/#\/shopping$/);
  await tabs.getByRole('button', { name: 'מתכונים' }).evaluate((tab: HTMLElement) => {
    tab.click();
    tab.click();
  });
  await expect(app.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
  // ואחר כך הלשוניות ממשיכות לעבוד
  await tabs.getByRole('button', { name: 'קניות' }).click();
  await expect(app).toHaveURL(/#\/shopping$/);
});

test('מתכון שיוצא מהספר אחרי שנכנסו דרך סוג: מגיעים לספר', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.goto('/#/category/desserts');
  await page.locator('.recipe-card').first().getByRole('button').first().click();
  await page.getByRole('button', { name: 'להוציא מהספר' }).click();
  await page.getByRole('button', { name: 'כן, להוציא' }).click();
  await expect(page.getByRole('heading', { name: 'כל המתכונים' })).toBeVisible();
});

test('רענון בזמן צלצול מעל חיפוש: חזרה עוצרת את הצלצול, והחיפוש נשאר', async ({ app }) => {
  await go(app, '/recipe/seed-shakshuka/cook');
  await app.getByRole('button', { name: 'טיימר', exact: true }).click();
  await app.getByRole('dialog').getByRole('button', { name: '10 דקות', exact: true }).click();
  await sheetGone(app);
  await go(app, '/');
  await app.getByRole('searchbox').fill('עוגה');
  await expect(app.locator('.home-searching')).toBeVisible();
  // בלי שעון מדומה, כי הבאג היה בסדר שבו הדברים נפתחים אחרי רענון
  await app.evaluate(() => {
    const timers = JSON.parse(localStorage.getItem('mk:timers')!) as { endAt: number }[];
    localStorage.setItem('mk:timers', JSON.stringify(timers.map((t) => ({ ...t, endAt: Date.now() - 1000 }))));
  });
  await app.reload();
  const alert = app.getByRole('alertdialog', { name: 'הזמן נגמר' });
  await expect(alert).toBeVisible();
  await expect(app.locator('.home-searching')).toBeAttached();
  // שתי תחנות: החיפוש, ומעליו הצלצול. הן נוספות רגע אחרי הציור, ואצבע לעולם לא מספיקה לפניהן כמו מחשב
  await expect.poll(() => app.evaluate(() => (history.state as { layers?: number }).layers)).toBe(2);
  await app.goBack();
  await expect(alert).toBeHidden();
  await expect(app.getByRole('searchbox')).toHaveValue('עוגה');
});

test('מעבר למסך אחר ברגע שבו האפליקציה רק נפתחת לא הולך לאיבוד', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mk:welcomed', '2');
    // המסך כבר מצויר, אבל האפליקציה עוד לא התחילה להקשיב לכתובת
    const drawn = new MutationObserver(() => {
      if (!document.querySelector('main.app')) return;
      drawn.disconnect();
      location.hash = '/shopping';
    });
    drawn.observe(document, { subtree: true, childList: true });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('קניות');
});

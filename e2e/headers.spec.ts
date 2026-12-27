import { test as plain } from '@playwright/test';
import { expect, isBlocked, opened } from './app';

plain('אתר אחר לא יכול להציג את הספר בתוכו', async ({ page, baseURL }) => {
  const blocked: string[] = [];
  page.on('console', (m) => isBlocked(m.text()) && blocked.push(m.text()));
  await page.route('http://other-site.test/', (r) => r.fulfill({ contentType: 'text/html', body: `<h1>אתר אחר</h1><iframe src="${baseURL}/"></iframe>` }));
  await page.goto('http://other-site.test/');
  await expect.poll(() => blocked.join()).toContain('frame-ancestors');
  await expect(page.frameLocator('iframe').locator('main.app')).toHaveCount(0);
});

plain('קוד שהוזרק לדף, או תמונה מאתר אחר, לא נטענים, והבדיקות רואות את זה', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (m) => isBlocked(m.text()) && blocked.push(m.text()));
  await page.addInitScript(() => localStorage.setItem('mk:welcomed', '2'));
  await page.goto('/');
  await opened(page);
  expect(blocked).toEqual([]);
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.body.append(script);
    new Image().src = 'https://other-site.test/track.gif';
  });
  await expect.poll(() => blocked.length).toBe(2);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
});

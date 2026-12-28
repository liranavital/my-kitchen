import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4300);
// בסביבת הענן יש Chromium מותקן מראש. במחשב רגיל: npx playwright install chromium
const preinstalled = '/opt/pw-browsers/chromium';

/** בדיקות מסך על הגרסה הבנויה, במידות של טלפון */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : 3,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    contextOptions: { reducedMotion: 'reduce' },
    // בלי service worker: כל בדיקה מקבלת את הקבצים שנבנו עכשיו
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: existsSync(preinstalled) ? { executablePath: preinstalled } : {} } },
    // המנוע של האייפון שלה. לא אייפון אמיתי: שיתוף, מצלמה והתקנה עדיין בודקים ביד
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});

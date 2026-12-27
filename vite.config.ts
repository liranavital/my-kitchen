/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { devApi } from './server/devApi';
import { pagesHeaders } from './server/pagesHeaders';
import { SHARE_PARAMS } from './src/lib/shareTarget';

export default defineConfig({
  plugins: [
    react(),
    devApi(),
    pagesHeaders(),
    VitePWA({
      // appUpdate.ts מחליט מתי להחליף גרסה, כדי שהמסך לא יקפוץ באמצע כתיבה או בישול
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'המטבח של אמא',
        short_name: 'המטבח של אמא',
        description: 'כל המתכונים האהובים במקום אחד',
        lang: 'he',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fbf4e8',
        theme_color: '#f7e4bf',
        categories: ['food', 'lifestyle'],
        // באנדרואיד: "שיתוף" מכרום או מ-WhatsApp מציע גם את האפליקציה
        share_target: { action: '/', method: 'GET', enctype: 'application/x-www-form-urlencoded', params: SHARE_PARAMS },
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // מסכי הפתיחה מוצגים רק בהפעלה מהמסך הבית – אין צורך לשמור אותם במטמון
        globIgnores: ['splash/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts', '.claude/hooks/*.test.mjs'],
  },
});

/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { devApi } from './server/devApi';
import { SHARE_PARAMS } from './src/lib/shareTarget';

export default defineConfig({
  plugins: [
    react(),
    devApi(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'המטבח של אמא',
        short_name: 'המטבח של אמא',
        description: 'כל הטעמים, הריחות והמתכונים האהובים במקום אחד',
        lang: 'he',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fbf5ea',
        theme_color: '#fbf5ea',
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
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
});

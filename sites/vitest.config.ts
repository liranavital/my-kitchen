import { defineConfig } from 'vitest/config';

/** npm run test:sites. קובץ נפרד, כדי ש-npm test וה-CI לא יפנו לאתרים */
export default defineConfig({ test: { include: ['sites/**/*.sites.ts'], testTimeout: 120_000, reporters: ['default'] } });

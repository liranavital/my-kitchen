/**
 * הכותרות מ-public/_headers, כמו ש-Cloudflare Pages שולח אותן. בלי זה הבדיקות היו רצות
 * על אתר פתוח יותר מהאמיתי, וחסימה של משהו שצריך הייתה מתגלה רק אצלה.
 */
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

interface Rule {
  path: RegExp;
  headers: [name: string, value: string][];
}

export function readHeaders(file: string): Rule[] {
  const rules: Rule[] = [];
  for (const line of file.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const colon = line.indexOf(':');
      rules.at(-1)?.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
    } else {
      const parts = line.trim().split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
      rules.push({ path: new RegExp(`^${parts.join('.*')}$`), headers: [] });
    }
  }
  return rules;
}

/** כל הכללים שמתאימים לכתובת חלים יחד, ולא רק הראשון */
export const headersFor = (rules: Rule[], path: string): Record<string, string> =>
  Object.fromEntries(rules.filter((r) => r.path.test(path)).flatMap((r) => r.headers));

export function pagesHeaders(file = 'public/_headers'): Plugin {
  return {
    name: 'my-kitchen-headers',
    configurePreviewServer(server) {
      const rules = readHeaders(readFileSync(file, 'utf8'));
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url ?? '/', 'http://x');
        // ב-Cloudflare הכותרות חלות על קבצים בלבד, ולא על הפונקציות
        if (!pathname.startsWith('/api/')) for (const [name, value] of Object.entries(headersFor(rules, pathname))) res.setHeader(name, value);
        next();
      });
    },
  };
}

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FetchFn } from '../server/safeFetch';

/**
 * דפים אמיתיים מאתרי מתכונים. כאן נשמרת רק האמת שלנו: כתובת, שמות מצרכים וכמויות, כפי שנקראו מהדף בעין.
 * הדף עצמו נשמר במטמון מחוץ ל-git, ונטען מהאתר פעם אחת בלבד.
 */
export interface SitePage {
  url: string;
  /** [שם המצרך, הכמות כמו שהיא כתובה בדף]. כמות ריקה: לא כתובה */
  ingredients: [name: string, amount: string][];
}

const CACHE = join(import.meta.dirname, '.cache');
interface Saved {
  url: string;
  status: number;
  headers: Record<string, string>;
  body: string;
}
const fileOf = (url: string) => join(CACHE, `${createHash('sha256').update(url).digest('hex').slice(0, 20)}.json`);

export const network = { calls: 0 };

/** fetch שפונה לאתר פעם אחת, וזוכר גם סירוב: חסימה נרשמת ולא מנסים לעקוף אותה */
export const cachedFetch: FetchFn = async (url, init) => {
  // תמונות לא בודקים כאן, ואין סיבה להעמיס בשבילן על האתר
  if (String((init.headers as Record<string, string>)?.accept).startsWith('image/')) return new Response(null, { status: 404 });
  if (!existsSync(fileOf(url))) {
    network.calls += 1;
    mkdirSync(CACHE, { recursive: true });
    const res = await fetch(url, init);
    const headers = Object.fromEntries(['content-type', 'location'].flatMap((h) => (res.headers.get(h) ? [[h, res.headers.get(h)!]] : [])));
    const saved: Saved = { url, status: res.status, headers, body: Buffer.from(await res.arrayBuffer()).toString('base64') };
    writeFileSync(fileOf(url), JSON.stringify(saved));
  }
  const { status, headers, body } = JSON.parse(readFileSync(fileOf(url), 'utf8')) as Saved;
  return new Response(status === 204 || status === 304 ? null : Buffer.from(body, 'base64'), { status, headers });
};

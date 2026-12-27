import { describe, expect, it } from 'vitest';
import { importRecipe } from '../server/importRecipe';
import { compare, type Verdict } from './compare';
import { cachedFetch, network, type SitePage } from './pages';
import pages from './pages.json' with { type: 'json' };

interface Row extends Verdict {
  name: string;
  state: 'clean' | 'dirty' | 'unread' | 'blocked';
  /** האפליקציה אומרת לה לבדוק שלא חסר כלום */
  warned: boolean;
}

/**
 * SITES_API=https://...pages.dev/api/import בודק את אותם דפים דרך השרת שעלה: אתרים חוסמים שרתים, ולא מחשב בבית.
 * כאן אין מטמון, ולכן מריצים את זה רק בסוף.
 */
const API = process.env.SITES_API;
const load = async (url: string): ReturnType<typeof importRecipe> => {
  if (!API) return importRecipe(url, { fetch: cachedFetch });
  const res = await fetch(`${API}?url=${encodeURIComponent(url)}`);
  return { status: res.status, body: await res.json() } as Awaited<ReturnType<typeof importRecipe>>;
};

async function check(page: SitePage): Promise<Row> {
  const { status, body } = await load(page.url);
  const name = decodeURI(page.url).replace(/^https?:\/\/(?:www\.)?/, '').slice(0, 58);
  const none = { missing: [], wrong: [], foreign: [], warned: false };
  if ('error' in body) return { ...none, name: `${name} ${body.error}`, state: body.error === 'blocked' ? 'blocked' : 'unread' };
  expect(status).toBe(200);
  const verdict = compare(page, body.recipe.ingredients);
  const clean = !verdict.missing.length && !verdict.wrong.length && !verdict.foreign.length && body.recipe.steps.length > 0;
  return { ...verdict, name, state: clean ? 'clean' : 'dirty', warned: !!body.recipe.guessed };
}

describe('ייבוא מדפים אמיתיים', async () => {
  // דף אחד בכל פעם לכל אתר, כדי לא להעמיס
  const bySite = Object.groupBy(pages as unknown as SitePage[], (p) => new URL(p.url).host.split('.').slice(-3).join('.'));
  const rows = (await Promise.all(Object.values(bySite).map(async (list) => {
    const done: Row[] = [];
    for (const page of list!) done.push(await check(page));
    return done;
  }))).flat();
  const opened = rows.filter((r) => r.state !== 'blocked');
  const clean = rows.filter((r) => r.state === 'clean');
  const silent = rows.filter((r) => r.missing.length && !r.warned);

  const MARK = { clean: '✓', dirty: '✗', unread: '∅', blocked: '⛔' };
  const report = rows.flatMap((r) => [
    `${MARK[r.state]} ${r.name}${r.warned ? ' (עם אזהרה)' : ''}`,
    ...r.missing.map((m) => `     חסר: ${m}`),
    ...r.wrong.map((m) => `     כמות: ${m}`),
    ...r.foreign.map((m) => `     זר: ${m}`),
  ]);
  console.log(`${report.join('\n')}\n\n${pages.length} דפים, ${Object.keys(bySite).length} אתרים. נפתחו ${opened.length}, מלאים ונקיים ${clean.length} (${Math.round((100 * clean.length) / opened.length)}%), חסומים ${rows.length - opened.length}. פניות לרשת: ${network.calls}`);

  it('שום מצרך לא נעלם בלי אזהרה', () => {
    expect(silent.map((r) => [r.name, r.missing])).toEqual([]);
  });
  it('לפחות 80% מהדפים שנפתחו מלאים ונקיים', () => {
    expect(clean.length / opened.length).toBeGreaterThanOrEqual(0.8);
  });
});

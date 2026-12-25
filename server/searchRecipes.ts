/**
 * חיפוש מתכונים ברשת דרך Brave Search. נדלק מעצמו כשמוגדר מפתח, בלי שינוי קוד:
 *   Cloudflare Pages → הפרויקט → Settings → Variables and Secrets → להוסיף RECIPE_SEARCH_KEY (מסוג Secret) → לפרוס שוב.
 *   במחשב: RECIPE_SEARCH_KEY=... npm run dev
 * המפתח נשאר בשרת ולא מגיע לטלפון. להחלפת ספק: פונקציה אחת אחרת במקום askBrave.
 */
import type { FoundRecipe } from '../src/lib/recipeSearch/types';
import { cleanTitle } from './recipeFromHtml';
import { textLine } from './html';
import { publicUrl, type FetchFn } from './safeFetch';

export interface SearchEnv {
  RECIPE_SEARCH_KEY?: string;
}
export type SearchError = 'disabled' | 'bad_request' | 'bad_key' | 'busy' | 'failed';
export type SearchResult = { status: number; body: { results: FoundRecipe[] } | { error: SearchError } };

const MAX_RESULTS = 10;
const SUMMARY_LENGTH = 110;
/** אתרים שאין בהם דף מתכון שאפשר לקרוא: סרטונים, רשתות חברתיות, חנויות */
const NOT_RECIPE_SITES = /(?:^|\.)(?:youtube|youtu|facebook|instagram|tiktok|pinterest|twitter|x|reddit|wikipedia|linkedin|amazon|aliexpress)\.[a-z.]+$/;

const fail = (status: number, error: SearchError): SearchResult => ({ status, body: { error } });

export const searchEnabled = (env: SearchEnv) => !!env.RECIPE_SEARCH_KEY;

export async function searchRecipes(rawQuery: string, env: SearchEnv, fetchFn: FetchFn = (u, init) => fetch(u, init)): Promise<SearchResult> {
  if (!env.RECIPE_SEARCH_KEY) return fail(503, 'disabled');
  const query = rawQuery.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!query) return fail(400, 'bad_request');
  let res: Response;
  try {
    res = await askBrave(/מתכו/.test(query) ? query : `מתכון ${query}`, env.RECIPE_SEARCH_KEY, fetchFn);
  } catch {
    return fail(502, 'failed');
  }
  if (!res.ok) return fail(...(await providerError(res)));
  const data = (await res.json().catch(() => null)) as BraveReply | null;
  return data ? { status: 200, body: { results: toResults(data) } } : fail(502, 'failed');
}

interface BraveReply {
  web?: { results?: { title?: unknown; url?: unknown; description?: unknown; profile?: { name?: unknown } }[] };
}

/** https://api-dashboard.search.brave.com/app/documentation/web-search */
function askBrave(query: string, key: string, fetchFn: FetchFn): Promise<Response> {
  const params = new URLSearchParams({ q: query, search_lang: 'he', count: '20', safesearch: 'strict', result_filter: 'web', text_decorations: 'false' });
  return fetchFn(`https://api.search.brave.com/res/v1/web/search?${params}`, {
    headers: { accept: 'application/json', 'x-subscription-token': key },
    signal: AbortSignal.timeout(8000),
  });
}

/** מפתח לא תקין יכול לחזור גם כ-422 עם הקוד SUBSCRIPTION_TOKEN_INVALID */
async function providerError(res: Response): Promise<[number, SearchError]> {
  const body = await res.text().catch(() => '');
  if (res.status === 401 || res.status === 403 || /SUBSCRIPTION_TOKEN/i.test(body)) return [503, 'bad_key'];
  if (res.status === 429 || res.status === 402) return [429, 'busy'];
  return [502, 'failed'];
}

/** שם, אתר ומשפט קצר. לא מעתיקים את הטקסט של האתר, רק עוזרים לבחור */
function toResults(data: BraveReply): FoundRecipe[] {
  const seen = new Set<string>();
  const out: FoundRecipe[] = [];
  for (const r of data.web?.results ?? []) {
    const url = typeof r.url === 'string' ? publicUrl(r.url) : null;
    if (!url || NOT_RECIPE_SITES.test(url.hostname) || url.pathname === '/' || seen.has(url.href)) continue;
    const site = textLine(String(r.profile?.name ?? '')) || url.hostname.replace(/^www\./, '');
    const title = cleanTitle(String(r.title ?? ''), [site, url.hostname]);
    if (!/[א-ת]/.test(title)) continue;
    seen.add(url.href);
    out.push({ id: url.href, title, site: site.slice(0, 60), summary: shorten(textLine(String(r.description ?? ''))), url: url.href });
    if (out.length === MAX_RESULTS) break;
  }
  return out;
}

function shorten(text: string): string {
  if (text.length <= SUMMARY_LENGTH) return text;
  return `${text.slice(0, SUMMARY_LENGTH).replace(/\s+\S*$/, '')}…`;
}

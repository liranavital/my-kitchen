/**
 * פנייה לאתרים חיצוניים בכתובת שהגיעה מבחוץ. כל הזהירות נמצאת כאן, במקום אחד:
 * רק אתרים ציבוריים, אותה בדיקה בכל הפניה, זמן קצוב, תקרת גודל, ובלי להעביר שום פרט מהבקשה של אמא.
 */
export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export class FetchFailure extends Error {
  constructor(public code: 'bad_url' | 'not_found' | 'blocked' | 'timeout' | 'wrong_type' | 'too_large' | 'failed') {
    super(code);
  }
}

const MAX_REDIRECTS = 5;
const INTERNAL_NAMES = /(?:^|\.)(?:localhost|local|localdomain|internal|intranet|private|corp|home|lan|arpa|test|invalid|onion)$/;

/**
 * הכתובת אם מותר לפנות אליה, או null.
 * אתרי מתכונים תמיד נמצאים בשם ולא במספר, ולכן כל כתובת מספרית נדחית: גם ציבורית, גם IPv6
 * וגם בצורות עוקפות (עשרוני, הקסדצימלי, אוקטלי). זה פשוט ובטוח יותר מרשימה של טווחים פנימיים.
 */
export function publicUrl(raw: string, base?: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim(), base);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const labels = host.split('.');
  // סיומת אמיתית היא אותיות (או xn--). זה מוציא IPv6 בסוגריים, IPv4 בכל צורה, ושמות פנימיים בלי נקודה
  if (labels.length < 2 || labels.some((l) => !l) || !/^(?:[a-z]{2,}|xn--[a-z0-9-]+)$/.test(labels.at(-1)!)) return null;
  if (INTERNAL_NAMES.test(host) || host.length > 253) return null;
  return url;
}

export interface SafeFetchOptions {
  fetch: FetchFn;
  accept: string;
  /** סוגי התוכן המותרים */
  type: RegExp;
  maxBytes: number;
  signal: AbortSignal;
  /** הכתובת של האפליקציה עצמה, כדי שהיא לא תפנה לעצמה במעגל */
  selfHost?: string;
}

export interface Fetched {
  /** הכתובת הסופית, אחרי ההפניות */
  url: URL;
  contentType: string;
  bytes: Uint8Array;
}

export async function safeFetch(raw: string, opts: SafeFetchOptions): Promise<Fetched> {
  let url = publicUrl(raw);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!url || url.host === opts.selfHost) throw new FetchFailure('bad_url');
      const res = await opts.fetch(url.href, {
        // הפניות נבדקות אחת אחת. redirect: 'follow' היה מדלג על הבדיקה
        redirect: 'manual',
        signal: opts.signal,
        headers: { accept: opts.accept, 'accept-language': 'he,en;q=0.7', 'user-agent': 'Mozilla/5.0 (compatible; RecipeReader/1.0)' },
      });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel();
        url = publicUrl(location, url.href);
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel();
        throw new FetchFailure(statusCode(res.status));
      }
      const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
      if (!opts.type.test(contentType) || Number(res.headers.get('content-length') ?? 0) > opts.maxBytes) {
        await res.body?.cancel();
        throw new FetchFailure(opts.type.test(contentType) ? 'too_large' : 'wrong_type');
      }
      return { url, contentType, bytes: await readCapped(res, opts.maxBytes) };
    }
    throw new FetchFailure('failed'); // מעגל של הפניות
  } catch (err) {
    if (err instanceof FetchFailure) throw err;
    throw new FetchFailure(opts.signal.aborted ? 'timeout' : 'failed');
  }
}

function statusCode(status: number): 'not_found' | 'blocked' | 'failed' {
  if (status === 404 || status === 410) return 'not_found';
  // 503 הוא בדרך כלל דף "אנחנו בודקים שאת לא רובוט"
  return [401, 402, 403, 406, 429, 451, 503].includes(status) ? 'blocked' : 'failed';
}

/** content-length יכול לשקר או לחסור, ולכן סופרים תוך כדי קריאה ועוצרים בתקרה */
async function readCapped(res: Response, max: number): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      throw new FetchFailure('too_large');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** מביא מתכון מכתובת של אתר: הדף, המתכון שבתוכו, והתמונה. נבדק עם fetch מדומה */
import type { ImportedRecipe, ImportErrorCode, ImportReply } from '../src/lib/importTypes';
import { decodeHtml, textLine } from './html';
import { secondLook, type AskPage } from './pageWithClaude';
import { extractPage } from './recipeFromHtml';
import { FetchFailure, publicUrl, safeFetch, type FetchFn } from './safeFetch';

type ImportResult = { status: number; body: ImportReply };

const PAGE_LIMIT = 4 * 1024 * 1024;
const IMAGE_LIMIT = 4 * 1024 * 1024;
/** בלי SVG: הוא יכול להכיל קוד */
const IMAGE_TYPE = /^image\/(?:jpe?g|png|webp|avif|gif)(?:;|$)/;

const STATUS: Record<ImportErrorCode, number> = { bad_url: 400, not_found: 404, blocked: 422, no_recipe: 422, timeout: 504, failed: 502, offline: 503 };
const fail = (error: ImportErrorCode, page?: Pick<ImportedRecipe, 'title' | 'image' | 'source'>): ImportResult => ({
  status: STATUS[error],
  body: page ? { error, page } : { error },
});

export interface ImportOptions {
  fetch?: FetchFn;
  selfHost?: string;
  pageTimeoutMs?: number;
  imageTimeoutMs?: number;
  /** מי ששואלים כשהקוד לא בטוח. בדרך כלל אין (pageWithClaude.ts) */
  askPage?: AskPage;
}

export async function importRecipe(rawUrl: string | null, opts: ImportOptions = {}): Promise<ImportResult> {
  const { fetch: fetchFn = (u, init) => fetch(u, init), selfHost, pageTimeoutMs = 12_000, imageTimeoutMs = 7_000 } = opts;
  if (!rawUrl || rawUrl.length > 2000 || !publicUrl(rawUrl)) return fail('bad_url');

  let html: string;
  let url: URL;
  try {
    const page = await safeFetch(rawUrl, {
      fetch: fetchFn,
      selfHost,
      accept: 'text/html,application/xhtml+xml',
      type: /^(?:text\/html|application\/xhtml\+xml)/,
      maxBytes: PAGE_LIMIT,
      signal: AbortSignal.timeout(pageTimeoutMs),
    });
    html = decodeHtml(page.bytes, page.contentType);
    url = withoutTracking(page.url);
  } catch (err) {
    const code = err instanceof FetchFailure ? err.code : 'failed';
    return fail(code === 'wrong_type' || code === 'too_large' ? 'no_recipe' : code);
  }

  const { recipe: found, title, site, images } = extractPage(html, url);
  // דף ריק שיש בו רק קוד: במקום לסרב, האתר שלח בדיקה אם פונה אליו אדם
  if (!found && !title && !textLine(html)) return fail('blocked');
  const source = { url: url.href, site };
  const { askPage } = opts;
  const [recipe, image] = await Promise.all([
    askPage && (!found || found.guessed) ? secondLook(found, title, html, askPage) : found,
    firstImage(images, url, { fetchFn, selfHost, imageTimeoutMs }),
  ]);
  if (!recipe) return fail('no_recipe', title ? { title, image, source } : undefined);
  return { status: 200, body: { recipe: { ...recipe, image, source } } };
}

/** התמונה הראשונה שנפתחת. מתכון בלי תמונה עדיף על בלי מתכון, ולכן שום תקלה כאן לא עוצרת */
async function firstImage(urls: string[], page: URL, opts: { fetchFn: FetchFn; selfHost?: string; imageTimeoutMs: number }): Promise<string | null> {
  const signal = AbortSignal.timeout(opts.imageTimeoutMs);
  for (const raw of urls.slice(0, 3)) {
    const target = publicUrl(raw, page.href);
    if (!target || signal.aborted) continue;
    try {
      const img = await safeFetch(target.href, { fetch: opts.fetchFn, selfHost: opts.selfHost, accept: 'image/webp,image/jpeg,image/png', type: IMAGE_TYPE, maxBytes: IMAGE_LIMIT, signal });
      if (img.bytes.length > 0) return `data:${img.contentType.split(';')[0]};base64,${toBase64(img.bytes)}`;
    } catch {
      /* מנסים את הבאה */
    }
  }
  return null;
}

function toBase64(bytes: Uint8Array): string {
  // הפונקציה המובנית מהירה פי כמה, וב-Cloudflare זמן המעבד מוגבל. ב-Node ישן היא עוד לא קיימת
  const native = (bytes as Uint8Array & { toBase64?: () => string }).toBase64;
  if (native) return native.call(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** מוריד סימני מעקב מהקישור שנשמר כמקור */
function withoutTracking(url: URL): URL {
  const clean = new URL(url.href);
  for (const key of [...clean.searchParams.keys()]) if (/^(?:utm_.*|fbclid|gclid|igshid|mc_[ce]id)$/i.test(key)) clean.searchParams.delete(key);
  clean.hash = '';
  return clean;
}

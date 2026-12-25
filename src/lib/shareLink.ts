/**
 * שיתוף מתכון כקישור: כל המתכון (בלי תמונה) דחוס בתוך הקישור עצמו.
 * מי שמקבל ב-WhatsApp לוחץ – והמתכון נכנס לספר שלו. בלי שרת ובלי הרשמה.
 *
 * הקישור מגיע מבחוץ, ולכן הפענוח זהיר: מגבלת גודל לפני ואחרי פריסה,
 * וכל שדה נבדק ומנורמל (טיפוס, אורך, ערכים מותרים) לפני שהוא נכנס לספר.
 */
import type { Recipe } from '../types';
import { normalizeRecipe } from './recipe';

export type SharedRecipe = Pick<
  Recipe,
  'id' | 'title' | 'categories' | 'tags' | 'prepMinutes' | 'cookMinutes' | 'servings' | 'servingsGuessed' | 'ingredients' | 'steps' | 'notes' | 'from' | 'story' | 'emoji' | 'occasions' | 'source'
>;

/** מגבלות – הרבה מעל כל מתכון אמיתי, הרבה מתחת למה שיכול להזיק */
export const LIMITS = {
  link: 60_000, // תווים בקישור
  json: 400_000, // בתים אחרי פריסה
  title: 200,
  line: 500,
  step: 2000,
  ingredients: 200,
  steps: 100,
  notes: 4000,
  from: 80,
  emoji: 8,
  tags: 20,
  tag: 40,
  url: 2000,
};

const toB64Url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function compress(bytes: Uint8Array): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw')));
  return new Uint8Array(await out.arrayBuffer());
}

/** פריסה עם תקרה: עוצרים ברגע שעוברים את המגבלה (הגנה מ"פצצת דחיסה") */
async function decompressCapped(bytes: Uint8Array, cap: number): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) {
      await reader.cancel();
      throw new Error('too large');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const lines = (v: unknown, maxItems: number, maxLen: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string')
        .slice(0, maxItems)
        .map((x) => x.slice(0, maxLen))
    : [];

/** הופך כל קלט (גם עוין) למתכון תקין ובטוח – או זורק שגיאה אם אין בו מתכון */
export function sanitizeShared(raw: unknown): SharedRecipe {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('bad recipe');
  const r = raw as Record<string, unknown>;
  // קודם חותכים לגודל סביר, ואז אותו שער כניסה כמו כל מתכון אחר
  const clean = normalizeRecipe({
    title: str(r.title, LIMITS.title),
    categories: r.categories,
    category: r.category, // קישורים מגרסה 1
    tags: lines(r.tags, LIMITS.tags, LIMITS.tag),
    prepMinutes: num(r.prepMinutes, 0, 1440, 0),
    cookMinutes: num(r.cookMinutes, 0, 1440, 0),
    servings: num(r.servings, 1, 200, 0),
    servingsGuessed: r.servingsGuessed,
    ingredients: lines(r.ingredients, LIMITS.ingredients, LIMITS.line),
    steps: lines(r.steps, LIMITS.steps, LIMITS.step),
    notes: str(r.notes, LIMITS.notes) || str(r.secretNotes, LIMITS.notes),
    from: str(r.from, LIMITS.from),
    story: str(r.story, LIMITS.notes),
    emoji: str(r.emoji, LIMITS.emoji),
    occasions: r.occasions,
    source: { url: str((r.source as { url?: unknown } | undefined)?.url, LIMITS.url), site: str((r.source as { site?: unknown } | undefined)?.site, LIMITS.from) },
  });
  if (!clean || (!clean.ingredients.length && !clean.steps.length)) throw new Error('bad recipe');
  const id = typeof r.id === 'string' && /^[\w-]{1,80}$/.test(r.id) ? r.id : '';
  return shareable({ ...clean, id });
}

/** רק מה ששולחים למשפחה: בלי תמונה, בלי לב ובלי יומן הבישולים */
function shareable(r: Recipe | (SharedRecipe & Partial<Recipe>)): SharedRecipe {
  const { id, title, categories, tags, prepMinutes, cookMinutes, servings, servingsGuessed, ingredients, steps, notes, from, story, emoji, occasions, source } = r;
  return { id, title, categories, tags, prepMinutes, cookMinutes, servings, servingsGuessed, ingredients, steps, notes, from, story, emoji, occasions, source };
}

export async function encodeRecipe(r: Recipe): Promise<string> {
  return toB64Url(await compress(new TextEncoder().encode(JSON.stringify(shareable(r)))));
}

export async function decodeRecipe(data: string): Promise<SharedRecipe> {
  if (typeof data !== 'string' || data.length > LIMITS.link || !/^[A-Za-z0-9_-]+$/.test(data)) throw new Error('bad link');
  const json = new TextDecoder().decode(await decompressCapped(fromB64Url(data), LIMITS.json));
  return sanitizeShared(JSON.parse(json));
}

/** אותו מתכון בדיוק? (כדי לא לשכפל, ולא לדרוס כשיש הבדלים) */
export function sameRecipe(a: Pick<Recipe, 'title' | 'ingredients' | 'steps'>, b: Pick<Recipe, 'title' | 'ingredients' | 'steps'>): boolean {
  const norm = (x: Pick<Recipe, 'title' | 'ingredients' | 'steps'>) => JSON.stringify([x.title.trim(), x.ingredients.map((l) => l.trim()), x.steps.map((l) => l.trim())]);
  return norm(a) === norm(b);
}

/** הקוד שבקישור (אחרי #/import/) מתוך טקסט חופשי – למשל הודעת WhatsApp שהודבקה */
export function importDataFromText(text: string): string | null {
  const m = text.match(/#\/import\/([A-Za-z0-9_-]{20,})/);
  return m ? m[1] : null;
}

export async function shareLink(r: Recipe, origin = location.origin): Promise<string> {
  return `${origin}/#/import/${await encodeRecipe(r)}`;
}

export const canShareLink = () => typeof CompressionStream !== 'undefined';

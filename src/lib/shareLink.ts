/**
 * שיתוף מתכון כקישור: כל המתכון (בלי תמונה) דחוס בתוך הקישור עצמו.
 * מי שמקבל ב-WhatsApp לוחץ – והמתכון נכנס לספר שלו. בלי שרת ובלי הרשמה.
 *
 * הקישור מגיע מבחוץ, ולכן הפענוח זהיר: מגבלת גודל לפני ואחרי פריסה,
 * וכל שדה נבדק ומנורמל (טיפוס, אורך, ערכים מותרים) לפני שהוא נכנס לספר.
 */
import { CATEGORIES, type CategoryId, type Recipe } from '../types';
import { OCCASIONS, type OccasionId } from './hebcal';

export type SharedRecipe = Pick<
  Recipe,
  'id' | 'title' | 'category' | 'prepMinutes' | 'cookMinutes' | 'servings' | 'ingredients' | 'steps' | 'secretNotes' | 'from' | 'story' | 'emoji' | 'occasions'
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
const optStr = (v: unknown, max: number): string | undefined => {
  const s = str(v, max).trim();
  return s ? s : undefined;
};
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
  const r = (raw ?? {}) as Record<string, unknown>;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('bad recipe');
  const title = str(r.title, LIMITS.title).trim();
  if (!title) throw new Error('bad recipe');
  const ingredients = lines(r.ingredients, LIMITS.ingredients, LIMITS.line);
  const steps = lines(r.steps, LIMITS.steps, LIMITS.step);
  if (!ingredients.length && !steps.length) throw new Error('bad recipe');
  const category = CATEGORIES.some((c) => c.id === r.category) ? (r.category as CategoryId) : 'mains';
  const occasions = Array.isArray(r.occasions)
    ? [...new Set(r.occasions.filter((o): o is OccasionId => typeof o === 'string' && Object.prototype.hasOwnProperty.call(OCCASIONS, o)))]
    : [];
  const id = typeof r.id === 'string' && /^[\w-]{1,80}$/.test(r.id) ? r.id : '';
  return {
    id,
    title,
    category,
    prepMinutes: num(r.prepMinutes, 0, 1440, 0),
    cookMinutes: num(r.cookMinutes, 0, 1440, 0),
    servings: num(r.servings, 1, 200, 4),
    ingredients,
    steps,
    secretNotes: str(r.secretNotes, LIMITS.notes),
    from: optStr(r.from, LIMITS.from),
    story: optStr(r.story, LIMITS.notes),
    emoji: optStr(r.emoji, LIMITS.emoji),
    occasions: occasions.length ? occasions : undefined,
  };
}

export async function encodeRecipe(r: Recipe): Promise<string> {
  const shared: SharedRecipe = {
    id: r.id,
    title: r.title,
    category: r.category,
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    servings: r.servings,
    ingredients: r.ingredients,
    steps: r.steps,
    secretNotes: r.secretNotes,
    from: r.from,
    story: r.story,
    emoji: r.emoji,
    occasions: r.occasions,
  };
  const json = new TextEncoder().encode(JSON.stringify(shared));
  return toB64Url(await compress(json));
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

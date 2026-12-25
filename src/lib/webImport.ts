/**
 * צד הטלפון של "מתכון מאתר": שולח את הכתובת ל-/api/import ומקבל טיוטה לבדיקה.
 * הדפדפן לא רשאי לקרוא אתרים אחרים בעצמו, ולכן השרת הקטן שלנו (functions/api/import.ts) עושה את זה.
 */
import type { RecipeDraft } from '../types';
import { guessCategories } from './guessCategory';
import { compressImage } from './image';
import type { ImportedRecipe, ImportErrorCode, ImportReply } from './importTypes';

export type { ImportedRecipe, ImportErrorCode } from './importTypes';

export class ImportFailure extends Error {
  constructor(
    public code: ImportErrorCode,
    /** מה שכן נקרא מהדף (שם, תמונה, מקור). מצטרף למתכון אם היא מדביקה את הטקסט בעצמה */
    public partial?: RecipeDraft,
  ) {
    super(code);
  }
}

/** מה אומרים לה, ומה עושים עכשיו. retry: יש טעם לנסות שוב את אותו קישור. copy: אפשר להעתיק את המתכון מהדף ביד */
export const IMPORT_HELP: Record<ImportErrorCode, { title: string; text: string; retry?: boolean; copy?: boolean }> = {
  offline: { title: 'אין כרגע אינטרנט', text: 'הקישור נשאר כאן. כשהאינטרנט יחזור, לוחצים "לנסות שוב".', retry: true },
  timeout: { title: 'האתר לא עונה כרגע', text: 'אפשר לנסות שוב עוד רגע, או להעתיק את המתכון מהדף:', retry: true, copy: true },
  failed: { title: 'לא הצלחתי להביא את המתכון', text: 'אפשר לנסות שוב, או להעתיק את המתכון מהדף:', retry: true, copy: true },
  blocked: { title: 'האתר הזה לא נותן לי לקרוא', text: 'אפשר להעתיק את המתכון מהדף ולהדביק כאן:', copy: true },
  no_recipe: { title: 'לא מצאתי מתכון מסודר בדף', text: 'אפשר להעתיק את המתכון מהדף ולהדביק כאן:', copy: true },
  not_found: { title: 'הדף הזה לא נמצא', text: 'אולי הקישור נחתך בדרך. כדאי להעתיק אותו שוב מהאתר ולהדביק כאן.' },
  bad_url: { title: 'זה לא קישור של אתר', text: 'כדאי להעתיק שוב את הקישור מהאתר ולהדביק כאן.' },
};

export interface ImportOptions {
  /** ביטול מהמסך. במקרה כזה נזרקת שגיאת ה-abort ולא ImportFailure */
  signal?: AbortSignal;
  timeoutMs?: number;
  /** מוחלף בבדיקות, כי הקטנת תמונה צריכה דפדפן */
  shrink?: (image: Blob) => Promise<string>;
}

/** מביא מתכון מאתר. unsure: המתכון נקרא מטקסט חופשי, ואולי חסר בו משהו. זורק ImportFailure */
export async function importFromLink(url: string, { signal, timeoutMs = 30_000, shrink = compressImage }: ImportOptions = {}): Promise<{ draft: RecipeDraft; unsure: boolean }> {
  if (navigator.onLine === false) throw new ImportFailure('offline');
  const abort = new AbortController();
  const cancel = () => abort.abort();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, timeoutMs);
  try {
    const reply = await ask(url, abort.signal);
    signal?.throwIfAborted();
    if ('recipe' in reply) return { draft: await toDraft(reply.recipe, shrink), unsure: !!reply.recipe.guessed };
    throw new ImportFailure(reply.error, reply.page && (await toDraft(reply.page, shrink)));
  } catch (err) {
    signal?.throwIfAborted();
    if (err instanceof ImportFailure) throw err;
    throw new ImportFailure(abort.signal.aborted ? 'timeout' : 'offline');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

async function ask(url: string, signal: AbortSignal): Promise<ImportReply> {
  const res = await fetch(`/api/import?url=${encodeURIComponent(url)}`, { signal });
  const reply = (await res.json().catch(() => null)) as Partial<{ recipe: ImportedRecipe; error: ImportErrorCode }> | null;
  signal.throwIfAborted();
  if (reply?.recipe) return { recipe: reply.recipe };
  // תשובה שלא מהקוד שלנו (למשל דף תקלה של האירוח)
  if (!reply?.error || !(reply.error in IMPORT_HELP)) return { error: res.status === 504 ? 'timeout' : 'failed' };
  return reply as ImportReply;
}

async function toDraft(r: Partial<ImportedRecipe>, shrink: (image: Blob) => Promise<string>): Promise<RecipeDraft> {
  const draft: RecipeDraft = { title: r.title, categories: guessCategories(r.title ?? '', r.ingredients), source: r.source };
  if (r.ingredients) draft.ingredients = r.ingredients;
  if (r.steps) draft.steps = r.steps;
  if (r.notes) draft.notes = r.notes;
  if (r.servings) draft.servings = r.servings;
  if (r.prepMinutes) draft.prepMinutes = r.prepMinutes;
  if (r.cookMinutes) draft.cookMinutes = r.cookMinutes;
  // תמונה שלא נפתחת לא שווה לאבד בגללה מתכון
  const image = r.image && (await toBlob(r.image).then(shrink).catch(() => undefined));
  if (image) draft.image = image;
  return draft;
}

async function toBlob(dataUrl: string): Promise<Blob> {
  const [head, data] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: head.slice(5).split(';')[0] });
}

/** הכתובת הראשונה בתוך טקסט שהודבק, או null. מזהה גם "www.site.co.il/..." בלי https */
export function findLink(text: string): string | null {
  const clean = text.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ');
  const full = clean.match(/https?:\/\/[^\s<>"']+/i)?.[0];
  const bare = full ? null : clean.match(/(?:^|\s)((?:www\.[a-z\d-]+(?:\.[a-z\d-]+)+|[a-z\d-]+(?:\.[a-z\d-]+)*\.(?:co\.il|org\.il|com|net|org))(?:\/[^\s<>"']*)?)/i)?.[1];
  const link = full ?? (bare ? `https://${bare}` : null);
  // סימן פיסוק בסוף משפט הוא לא חלק מהקישור. סוגר נשאר רק אם נפתח בתוך הקישור
  return link?.replace(/[.,;:!?…]+$/, '').replace(/\)+$/, (end) => (link.includes('(') ? end : '')) ?? null;
}

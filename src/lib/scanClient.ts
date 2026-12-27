/** צד הטלפון של צילום מתכון: הקטנת התמונות, שליחה ל-/api/scan והסבר פשוט כשלא מצליח */
import type { CategoryId, RecipeDraft } from '../types';
import { toJpeg } from './image';

export interface ScannedRecipe {
  readable: boolean;
  title: string;
  category: CategoryId;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  from: string | null;
  ingredients: string[];
  steps: string[];
  notes: string;
  uncertain: string[];
}

/** מה שנקרא מהצילום, מוכן לבדיקה בטופס */
export const scanToDraft = (r: ScannedRecipe, image?: string): RecipeDraft => ({
  title: r.title,
  categories: [r.category],
  ingredients: r.ingredients,
  steps: r.steps,
  notes: r.notes,
  uncertain: r.uncertain,
  image,
  from: r.from ?? undefined,
  servings: r.servings ?? undefined,
  prepMinutes: r.prepMinutes ?? undefined,
  cookMinutes: r.cookMinutes ?? undefined,
});

const CODE_KEY = 'mk:familyCode';
export const getFamilyCode = () => localStorage.getItem(CODE_KEY) ?? '';
export function setFamilyCode(code: string) {
  try {
    localStorage.setItem(CODE_KEY, code.trim());
  } catch {
    /* הצילום ממשיך, רק נשאל שוב בפעם הבאה */
  }
}

const NOT_NOW = 'הצילום לא זמין כרגע. אפשר לכתוב את המתכון, או לנסות שוב מאוחר יותר.';
const NOT_READABLE = 'לא הצלחתי לקרוא את התמונה. כדאי לצלם קרוב יותר, באור טוב וישר מלמעלה.';

/** מה שהיא רואה. תקלות שרק מפתח יכול לתקן (מפתח, חיוב, הגדרות) נראות לה אותו דבר, והפרט נכתב ליומן של הדפדפן */
export const SCAN_ERRORS: Record<string, string> = {
  offline: 'כדי לקרוא צילום צריך אינטרנט. אפשר לנסות שוב כשהוא יחזור.',
  not_configured: NOT_NOW,
  bad_key: NOT_NOW,
  no_credit: NOT_NOW,
  bad_code: 'מילת הקוד לא מתאימה. אפשר לבדוק אותה ולנסות שוב.',
  too_large: 'יש כאן יותר מדי תמונות בבת אחת. אפשר להסיר אחת ולנסות שוב.',
  bad_request: NOT_READABLE,
  unreadable: NOT_READABLE,
  refused: 'לא הצלחתי לקרוא את התמונה הזו. אפשר לנסות תמונה אחרת.',
  busy: 'יש עומס כרגע. אפשר לנסות שוב עוד רגע.',
  failed: 'לא הצלחתי לקרוא את הצילום. אפשר לנסות שוב.',
};

export class ScanError extends Error {
  constructor(public code: string) {
    super(SCAN_ERRORS[code] ?? SCAN_ERRORS.failed);
    console.warn('[צילום מתכון]', code);
  }
}

/** תמונה לסריקה: מספיק גדולה כדי לקרוא כתב יד, אבל קלה לשליחה ולשרת */
export async function prepareImage(file: File): Promise<{ dataUrl: string; media_type: string; data: string }> {
  const dataUrl = await toJpeg(file, 1400, 0.8);
  return { dataUrl, media_type: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) };
}

/** חיבור תקוע לא מחזיר אף פעם תשובה, והחלון של הצילום נעול עד שמגיעה אחת */
const SCAN_MS = 120_000;
const STATUS_MS = 8_000;

export async function scanImages(images: { media_type: string; data: string }[], timeoutMs = SCAN_MS): Promise<ScannedRecipe> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ScanError('offline');
  const signal = AbortSignal.timeout(timeoutMs);
  let res: Response;
  try {
    res = await fetch('/api/scan', {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', 'x-family-code': encodeURIComponent(getFamilyCode()) },
      body: JSON.stringify({ images }),
    });
  } catch {
    throw new ScanError(signal.aborted ? 'failed' : 'offline');
  }
  // האתר עלה בלי הפונקציות שלו (functions/api)
  if (res.status === 404 || res.status === 405) throw new ScanError('not_configured');
  const data = (await res.json().catch(() => ({}))) as { recipe?: ScannedRecipe; error?: string };
  if (!res.ok || !data.recipe) throw new ScanError(data.error ?? 'failed');
  return data.recipe;
}

function remember(status: { enabled: boolean; needsCode: boolean }) {
  try {
    sessionStorage.setItem('mk:scanStatus', JSON.stringify(status));
  } catch {
    /* בלי זה רק נשאל את השרת בכל כניסה */
  }
}

/** האם הסריקה הופעלה באתר (יש בשרת מפתח ומילת קוד)? נשמר לזמן הביקור */
export async function scanStatus(timeoutMs = STATUS_MS): Promise<{ enabled: boolean; needsCode: boolean }> {
  try {
    const cached = JSON.parse(sessionStorage.getItem('mk:scanStatus') ?? 'null');
    if (typeof cached?.enabled === 'boolean') return { enabled: cached.enabled, needsCode: !!cached.needsCode };
  } catch {
    /* שואלים את השרת מחדש */
  }
  try {
    const res = await fetch('/api/scan', { method: 'GET', signal: AbortSignal.timeout(timeoutMs) });
    const data = res.ok ? ((await res.json()) as { enabled?: boolean; needsCode?: boolean }) : {};
    const status = { enabled: !!data.enabled, needsCode: !!data.needsCode };
    remember(status);
    return status;
  } catch {
    return { enabled: false, needsCode: false };
  }
}

/** באיזה שלב עצרנו. נשמר בטלפון, כדי שגם אם האפליקציה נסגרה באמצע בישול, ממשיכים מאותו שלב */
export interface CookProgress {
  recipeId: string;
  step: number;
  at: number;
}

const KEY = 'mk:cooking';
/** אחרי כמה שעות זה כבר בישול חדש */
const FRESH_MS = 6 * 60 * 60 * 1000;

export function getCookProgress(now = Date.now(), storage: Pick<Storage, 'getItem'> = localStorage): CookProgress | null {
  try {
    const p = JSON.parse(storage.getItem(KEY) ?? 'null') as CookProgress | null;
    if (!p || typeof p.recipeId !== 'string' || !Number.isInteger(p.step) || p.step < 1) return null;
    return now - p.at < FRESH_MS ? p : null;
  } catch {
    return null;
  }
}

export function setCookProgress(recipeId: string, step: number, now = Date.now(), storage: Pick<Storage, 'setItem'> = localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ recipeId, step, at: now }));
  } catch {
    /* לא נורא: רק לא ייזכר באיזה שלב היינו */
  }
}

export function clearCookProgress(storage: Pick<Storage, 'removeItem'> = localStorage) {
  try {
    storage.removeItem(KEY);
  } catch {
    /* כנ"ל */
  }
}

/**
 * באיזה שלב עצרנו, ולכמה מנות. נשמר בטלפון, כדי שגם אם האפליקציה נסגרה באמצע בישול ממשיכים מאותו מקום.
 * אפשר לבשל כמה דברים במקביל: מרק על האש ועוגה בתנור. לכל מתכון המקום שלו.
 */
export interface CookProgress {
  recipeId: string;
  step: number;
  /** כמה מנות היא בחרה. בלי זה הכמויות היו חוזרות באמצע הבישול למה שכתוב במתכון */
  servings?: number;
  /** בצק שנח לילה במקרר, או חמין. ממשיכים אותו גם למחרת */
  slow?: boolean;
  at: number;
}

const KEY = 'mk:cooking';
/** אחרי כמה שעות זה כבר בישול חדש */
const FRESH_MS = 6 * 60 * 60 * 1000;
const SLOW_FRESH_MS = 24 * 60 * 60 * 1000;

function valid(p: Partial<CookProgress> | null): p is CookProgress {
  return !!p && typeof p.recipeId === 'string' && Number.isInteger(p.step) && p.step! >= 1 && typeof p.at === 'number';
}

/** כל מה שמתבשל עכשיו, מהאחרון שנגעו בו */
export function cookingNow(now = Date.now(), storage: Pick<Storage, 'getItem'> = localStorage): CookProgress[] {
  try {
    const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '[]');
    // עד גרסה 2.0 נשמר מתכון אחד בלבד
    const list = (Array.isArray(saved) ? saved : [saved]) as (Partial<CookProgress> | null)[];
    return list.filter(valid).filter((p) => now - p.at < (p.slow ? SLOW_FRESH_MS : FRESH_MS));
  } catch {
    return [];
  }
}

export const getCookProgress = (recipeId: string, now = Date.now(), storage: Pick<Storage, 'getItem'> = localStorage): CookProgress | null =>
  cookingNow(now, storage).find((p) => p.recipeId === recipeId) ?? null;

export function setCookProgress(progress: Omit<CookProgress, 'at'>, now = Date.now(), storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  try {
    const others = cookingNow(now, storage).filter((p) => p.recipeId !== progress.recipeId);
    storage.setItem(KEY, JSON.stringify([{ ...progress, at: now }, ...others].filter(valid)));
  } catch {
    /* לא נורא: רק לא ייזכר באיזה שלב היינו */
  }
}

export function clearCookProgress(recipeId: string, now = Date.now(), storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  setCookProgress({ recipeId, step: 0 }, now, storage);
}

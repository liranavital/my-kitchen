/**
 * צד הטלפון של "מתכון מאתר": שולח את הכתובת ל-/api/import ומקבל טיוטה לבדיקה.
 * הדפדפן לא רשאי לקרוא אתרים אחרים בעצמו, ולכן השרת הקטן שלנו (functions/api/import.ts) עושה את זה.
 */
import type { RecipeDraft } from '../types';

/** מה ש-/api/import מחזיר כשהצליח. מוגדר כאן כדי שגם השרת וגם הטלפון ישתמשו באותו מבנה */
export interface ImportedRecipe {
  title: string;
  ingredients: string[];
  steps: string[];
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  /** data URL של תמונת המתכון, אם הצלחנו להביא */
  image: string | null;
  source: { url: string; site: string };
}

export type ImportErrorCode =
  | 'offline' // אין אינטרנט
  | 'bad_url' // זו לא כתובת של אתר
  | 'not_found' // הדף לא קיים
  | 'blocked' // האתר לא מרשה לקרוא ממנו
  | 'no_recipe' // הדף נפתח, אבל אין בו מתכון מסודר
  | 'timeout'
  | 'failed';

export class ImportFailure extends Error {
  constructor(public code: ImportErrorCode) {
    super(code);
  }
}

/** מביא מתכון מאתר. זורק ImportFailure */
export async function importFromLink(url: string): Promise<RecipeDraft> {
  void url;
  throw new ImportFailure('failed');
}

/** הכתובת הראשונה בתוך טקסט שהודבק, או null */
export function findLink(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
}

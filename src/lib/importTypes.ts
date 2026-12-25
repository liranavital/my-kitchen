/**
 * מה שעובר בין הטלפון ל-/api/import. קובץ נפרד בלי קוד של דפדפן, כדי שגם השרת וגם הטלפון ישתמשו בו.
 */
export interface ImportedRecipe {
  title: string;
  ingredients: string[];
  steps: string[];
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  /** טיפ שהיה כתוב ליד ההכנה */
  notes?: string;
  /** נקרא מהטקסט של הדף ולא ממתכון מסודר, ולכן אומרים לה לבדוק שלא חסר כלום */
  guessed?: boolean;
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

/** page: מה שכן הצלחנו לקרוא מדף בלי מתכון מסודר (שם ותמונה), כדי להשלים איתו טקסט שיודבק אחר כך */
export type ImportReply = { recipe: ImportedRecipe } | { error: ImportErrorCode; page?: Pick<ImportedRecipe, 'title' | 'image' | 'source'> };

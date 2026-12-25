import type { RecipeDraft } from '../../types';

/** תוצאה אחת בחיפוש מתכונים */
export interface FoundRecipe {
  id: string;
  title: string;
  /** מאיפה: שם האתר, או "מהרעיונות של האפליקציה" */
  site: string;
  /** שורה קצרה על המתכון */
  summary: string;
  /** תוצאה מהרשת: הכתובת, שממנה מביאים את המתכון עם importFromLink */
  url?: string;
  /** תוצאה שהמתכון המלא שלה כבר אצלנו */
  recipe?: RecipeDraft;
}

/**
 * מנוע חיפוש מתכונים. המסך מכיר רק את הממשק הזה, ולכן החלפת ספק לא נוגעת במסכים.
 *  - demo: מחפש במתכונים שכתובים בתוך האפליקציה. עובד תמיד, גם בלי אינטרנט ובלי מפתח.
 *  - web:  מחפש ברשת דרך /api/search. נדלק מעצמו כשמוגדר מפתח בשרת.
 */
export interface RecipeSearch {
  readonly kind: 'demo' | 'web';
  search(query: string): Promise<FoundRecipe[]>;
}

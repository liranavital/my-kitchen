import type { OccasionId } from './lib/hebcal';

/**
 * מודל הנתונים. כל מתכון שמגיע מבחוץ (מהזיכרון של הטלפון, מעותק שמור, מקישור או מאתר)
 * עובר דרך normalizeRecipe ב-lib/recipe.ts, ולכן שאר הקוד יכול לסמוך על הצורה הזו.
 */

export type CategoryId = 'salads' | 'soups' | 'mains' | 'sides' | 'baking' | 'desserts' | 'holidays';

export interface Category {
  id: CategoryId;
  label: string;
  emoji: string;
}

export const CATEGORIES: Category[] = [
  { id: 'salads', label: 'סלטים', emoji: '🥗' },
  { id: 'soups', label: 'מרקים', emoji: '🍲' },
  { id: 'mains', label: 'עיקריות', emoji: '🍗' },
  { id: 'sides', label: 'תוספות', emoji: '🍚' },
  { id: 'baking', label: 'מאפים', emoji: '🥖' },
  { id: 'desserts', label: 'קינוחים', emoji: '🍰' },
  { id: 'holidays', label: 'חגים', emoji: '🕎' },
];

export const DEFAULT_CATEGORY: CategoryId = 'mains';

export function categoryOf(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES.find((c) => c.id === DEFAULT_CATEGORY)!;
}

/** הקטגוריה הראשית (הראשונה) – קובעת את הצבע והאיור של המתכון */
export const mainCategory = (r: Pick<Recipe, 'categories'>): CategoryId => r.categories[0] ?? DEFAULT_CATEGORY;

/** תגיות מוצעות בטופס. אמא יכולה להוסיף גם משלה. */
export const SUGGESTED_TAGS = ['פרווה', 'חלבי', 'בשרי', 'מהיר', 'קל', 'לאירוח', 'הילדים אוהבים', 'בלי גלוטן'];

export interface RecipeSource {
  /** הכתובת המלאה של המתכון המקורי */
  url: string;
  /** שם האתר לתצוגה */
  site: string;
}

export interface Recipe {
  id: string;
  title: string;
  /** לפחות אחת. הראשונה היא הראשית */
  categories: CategoryId[];
  /** מילים חופשיות שעוזרות למצוא: "פרווה", "מהיר" */
  tags: string[];
  /** זמן הכנה בדקות (עבודה) */
  prepMinutes: number;
  /** זמן בישול/אפייה בדקות */
  cookMinutes: number;
  /** מספר המנות שאליו מתייחסות הכמויות */
  servings: number;
  /** לא כתוב כמה מנות יוצאות. servings הוא רק בסיס לחישוב, ולא מראים אותו */
  servingsGuessed?: true;
  /** שורות מצרכים עם הכמות ("2 כוסות קמח"). שורה שמסתיימת בנקודתיים היא כותרת־משנה ("לבצק:") */
  ingredients: string[];
  steps: string[];
  /** ההערות האישיות של אמא */
  notes: string;
  /** של מי המתכון במקור ("סבתא רחל") */
  from?: string;
  /** הסיפור מאחורי המתכון */
  story?: string;
  /** חגים ומועדים שהמתכון מתאים להם */
  occasions?: OccasionId[];
  /** מאיזה אתר הגיע */
  source?: RecipeSource;
  /** כמה פעמים בושל, ומתי לאחרונה */
  cookedCount?: number;
  lastCooked?: number;
  /** תמונה כ-data URL (מוקטנת) */
  image?: string;
  emoji?: string;
  favorite: boolean;
  /** מתי הלב נוסף או הוסר לאחרונה. בלי זה עותק ישן היה מחזיר לב שהיא הורידה */
  favoriteAt?: number;
  createdAt: number;
  updatedAt: number;
}

/**
 * טיוטה: מתכון שעוד לא נשמר. כל דרכי ההוספה (כתיבה, הדבקה, אתר, צילום, חיפוש)
 * מייצרות טיוטה, והיא נפתחת בטופס לבדיקה לפני השמירה.
 */
export type RecipeDraft = Partial<Omit<Recipe, 'id' | 'cookedCount' | 'lastCooked' | 'favoriteAt' | 'createdAt' | 'updatedAt'>> & {
  /** מילים שהיה קשה לקרוא בצילום */
  uncertain?: string[];
};

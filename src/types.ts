export type CategoryId = 'salads' | 'soups' | 'mains' | 'baking' | 'desserts' | 'holidays';

export interface Category {
  id: CategoryId;
  label: string;
  emoji: string;
}

export const CATEGORIES: Category[] = [
  { id: 'salads', label: 'סלטים', emoji: '🥗' },
  { id: 'soups', label: 'מרקים', emoji: '🍲' },
  { id: 'mains', label: 'עיקריות', emoji: '🍗' },
  { id: 'baking', label: 'מאפים', emoji: '🥖' },
  { id: 'desserts', label: 'קינוחים', emoji: '🍰' },
  { id: 'holidays', label: 'מתכוני חג', emoji: '🕎' },
];

export function categoryOf(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[2];
}

export interface Recipe {
  id: string;
  title: string;
  category: CategoryId;
  /** זמן הכנה בדקות (עבודה) */
  prepMinutes: number;
  /** זמן בישול/אפייה בדקות */
  cookMinutes: number;
  /** מספר מנות בסיסי שאליו מתייחסות הכמויות */
  servings: number;
  /** שורות מצרכים. שורה שמסתיימת בנקודתיים היא כותרת־משנה (למשל "לבצק:") */
  ingredients: string[];
  steps: string[];
  /** הסודות של אמא */
  secretNotes: string;
  /** של מי המתכון במקור ("סבתא רחל") */
  from?: string;
  /** הסיפור מאחורי המתכון – זיכרון, מאיפה הגיע, מתי מכינים */
  story?: string;
  /** חגים ומועדים שהמתכון מתאים להם (שבת, חנוכה...) */
  occasions?: import('./lib/hebcal').OccasionId[];
  /** כמה פעמים בושל (נרשם בסוף מצב בישול) */
  cookedCount?: number;
  lastCooked?: number;
  /** תמונה כ-data URL (דחוסה) */
  image?: string;
  emoji?: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

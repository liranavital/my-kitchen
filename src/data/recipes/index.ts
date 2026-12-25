import type { Recipe } from '../../types';
import { FIRST_RECIPES } from './first';

/**
 * מתכונים ישראליים ביתיים שנכתבו במיוחד לאפליקציה (לא הועתקו מאתרים).
 * starter: נמצא בספר כבר בפתיחה הראשונה. השאר הם רעיונות שמופיעים בחיפוש, ונכנסים לספר רק אם אמא בוחרת.
 */
export type BookRecipe = Omit<Recipe, 'createdAt' | 'updatedAt'> & { starter?: boolean };

export const COLLECTION: BookRecipe[] = [...FIRST_RECIPES.map((r) => ({ ...r, starter: true }))];

/** המתכונים לפתיחה ראשונה, בלי הסימון הפנימי */
export const STARTER_RECIPES: Omit<Recipe, 'createdAt' | 'updatedAt'>[] = COLLECTION.filter((r) => r.starter).map(({ starter: _, ...r }) => r);

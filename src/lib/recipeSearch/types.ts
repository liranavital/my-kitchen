import type { RecipeDraft } from '../../types';

/** רעיון אחד: מתכון שכתוב בתוך האפליקציה */
export interface FoundRecipe {
  id: string;
  title: string;
  /** שורה קצרה על המתכון */
  summary: string;
  /** המתכון המלא, מוכן להיכנס לספר */
  recipe: RecipeDraft;
}

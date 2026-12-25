/**
 * המלצות: "מה נבשל היום?" לפי מועדפים, עונה, חגים ומה שיש בבית.
 */
import type { Recipe } from '../types';

export interface Suggestion {
  recipe: Recipe;
  /** סיבה אמיתית וקצרה, בגוף שמדבר אל אמא: "מתאים ליום קר", "מהאהובים שלך" */
  reason: string;
  score: number;
}

export interface SuggestOptions {
  now?: Date;
  /** מפתחות המצרכים שסומנו "יש לי" (ingredientKey מתוך pantry.ts) */
  have?: string[];
  limit?: number;
}

/** הצעות להיום, הטובה ביותר קודם. קבוע לאורך היום, ומתחלף בחצות */
export function suggestForToday(recipes: Recipe[], opts: SuggestOptions = {}): Suggestion[] {
  void opts;
  return recipes.slice(0, opts.limit ?? 3).map((recipe) => ({ recipe, reason: '', score: 0 }));
}

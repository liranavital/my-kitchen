/**
 * "מה יש לי במקרר?": בוחרים מה יש בבית, ומקבלים מתכונים מדורגים לפי כמה מהמצרכים כבר יש – ומה חסר.
 */
import type { Recipe } from '../types';
import { adjustUnit, isHeaderLine } from './scale';
import { COMPOUND_HEADS, splitIngredient } from './ingredientName';
import { normalize } from './search';

/** מצרכים שכמעט תמיד יש בבית – לא נחשבים "חסרים" */
const STAPLES = ['מלח', 'פלפל', 'מים', 'שמן', 'סוכר', 'קמח'];

/** מפתח השוואה למצרך: המילה הראשונה, ביחיד, בלי סיומות רבים/נקבה */
/** המילים שמזהות את המצרך: מילה אחת, או שתיים בשם מורכב ("רסק עגבניות") */
export function ingredientWords(name: string): string {
  const words = name.trim().split(/\s+/);
  return COMPOUND_HEADS.has(words[0]) && words[1] ? `${words[0]} ${words[1]}` : (words[0] ?? '');
}

export function ingredientKey(name: string): string {
  const words = normalize(adjustUnit(ingredientWords(name), 1)).split(' ');
  if (words.length > 1) return words.join(' ');
  const first = words[0] ?? '';
  return first.length > 3 ? first.replace(/(ות|ימ|ה|ת)$/, '') : first;
}

export function isStaple(key: string): boolean {
  return STAPLES.some((s) => ingredientKey(s) === key);
}

export interface PantryItem {
  key: string;
  label: string;
  /** בכמה מתכונים מופיע – כדי להציג קודם את הנפוצים */
  count: number;
}

/** כל המצרכים שמופיעים בספר (בלי הבסיסיים), מהנפוץ לנדיר */
export function pantryVocabulary(recipes: Recipe[]): PantryItem[] {
  const map = new Map<string, PantryItem>();
  for (const r of recipes) {
    const seen = new Set<string>();
    for (const line of r.ingredients) {
      if (isHeaderLine(line)) continue;
      const { name } = splitIngredient(line);
      const key = ingredientKey(name);
      if (!key || key.length < 2 || isStaple(key) || seen.has(key)) continue;
      seen.add(key);
      const label = adjustUnit(ingredientWords(name), 1);
      const item = map.get(key);
      if (item) item.count++;
      else map.set(key, { key, label, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'he'));
}

export interface PantryMatch {
  recipe: Recipe;
  have: string[];
  missing: string[];
  /** 0..1 – כמה מהמצרכים (שאינם בסיסיים) כבר יש */
  score: number;
}

export function recipeKeys(recipe: Recipe): { key: string; label: string }[] {
  const out = new Map<string, string>();
  for (const line of recipe.ingredients) {
    if (isHeaderLine(line)) continue;
    const { name } = splitIngredient(line);
    const key = ingredientKey(name);
    if (key && key.length >= 2 && !isStaple(key) && !out.has(key)) out.set(key, name);
  }
  return [...out].map(([key, label]) => ({ key, label }));
}

/** מתכונים שאפשר להכין עם מה שיש – הכי מתאימים קודם */
export function matchPantry(recipes: Recipe[], haveKeys: Iterable<string>): PantryMatch[] {
  const have = new Set(haveKeys);
  if (have.size === 0) return [];
  return recipes
    .map((recipe) => {
      const keys = recipeKeys(recipe);
      const got = keys.filter((k) => have.has(k.key));
      const missing = keys.filter((k) => !have.has(k.key));
      return { recipe, have: got.map((k) => k.label), missing: missing.map((k) => k.label), score: keys.length ? got.length / keys.length : 0 };
    })
    .filter((m) => m.have.length > 0)
    .sort((a, b) => b.score - a.score || a.missing.length - b.missing.length);
}

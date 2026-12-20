/**
 * "מה יש לי במקרר?": בוחרים מה יש בבית, ומקבלים מתכונים מדורגים לפי כמה מהמצרכים כבר יש – ומה חסר.
 */
import type { Recipe } from '../types';
import { adjustUnit, isHeaderLine } from './scale';
import { COMPOUND_HEADS, splitIngredient } from './ingredientName';
import { normalize } from './search';

/**
 * מצרכים שכמעט תמיד יש בבית – לא נחשבים "חסרים".
 * בודקים את השם המלא (בלי "הנמכה" של סיומות): "שמנת" היא לא "שמן", "פלפל אדום" הוא ירק.
 */
const STAPLE_RULES: [string, string[] | null][] = [
  // [מילה ראשונה, מילה שנייה מותרת (null = כל מילה שנייה, [] = רק בלי מילה שנייה)]
  ['מלח', null],
  ['מים', null],
  ['שמן', null],
  ['פלפל', ['שחור', 'לבן', 'גרוס']],
  ['סוכר', ['לבן', 'רגיל', 'דק']],
  ['קמח', ['לבן', 'רגיל']],
];

export function isStapleName(name: string): boolean {
  const [first = '', second] = normalize(name).split(' ');
  return STAPLE_RULES.some(([w, allowed]) => {
    if (first !== normalize(w)) return false;
    if (allowed === null || second === undefined) return allowed === null || w !== 'פלפל';
    return allowed.map(normalize).includes(second);
  });
}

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
      if (!key || key.length < 2 || isStapleName(name) || seen.has(key)) continue;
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
  /** שורות המצרכים המקוריות של מה שחסר – בדיוק מה שמוסיפים לרשימת הקניות */
  missingLines: string[];
  /** 0..1 – כמה מהמצרכים (שאינם בסיסיים) כבר יש */
  score: number;
}

export function recipeKeys(recipe: Recipe): { key: string; label: string; lines: string[] }[] {
  const out = new Map<string, { label: string; lines: string[] }>();
  for (const line of recipe.ingredients) {
    if (isHeaderLine(line)) continue;
    const { name } = splitIngredient(line);
    const key = ingredientKey(name);
    if (!key || key.length < 2 || isStapleName(name)) continue;
    const entry = out.get(key);
    if (entry) entry.lines.push(line);
    else out.set(key, { label: name, lines: [line] });
  }
  return [...out].map(([key, v]) => ({ key, label: v.label, lines: v.lines }));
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
      return {
        recipe,
        have: got.map((k) => k.label),
        missing: missing.map((k) => k.label),
        missingLines: missing.flatMap((k) => k.lines),
        score: keys.length ? got.length / keys.length : 0,
      };
    })
    .filter((m) => m.have.length > 0)
    .sort((a, b) => b.score - a.score || a.missing.length - b.missing.length);
}

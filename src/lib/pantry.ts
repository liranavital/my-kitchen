/**
 * "מה יש לי במקרר?": בוחרים מה יש בבית, ומקבלים מתכונים מדורגים לפי כמה מהמצרכים כבר יש – ומה חסר.
 */
import type { Recipe } from '../types';
import { COMPOUND_HEADS, splitIngredient } from './ingredientName';
import { isHeaderLine } from './scale';
import { normalize } from './normalize';
import { adjustUnit } from './units';

interface Basic {
  first: string;
  /** רק עם המילה השנייה הזו. בלי השדה: כל המשך מתאים */
  then?: string[];
  /** גם לבד, בלי מילה שנייה */
  alone?: boolean;
}

/** תבלינים יבשים. "כוסברה" לבד היא ירק, ו"פלפל אדום" גם */
const SPICES: Basic[] = [
  { first: 'מלח' },
  { first: 'פלפל', then: ['שחור', 'לבן', 'גרוס', 'אנגלי'] },
  ...['פפריקה', 'כמון', 'כורכום', 'קינמון', 'הל', 'זעתר', 'אורגנו', 'בהרט', 'ציפורן', 'סומק', 'קארי', "חוואיג'", "צ'ילי"].map((first) => ({ first })),
  { first: 'אגוז', then: ['מוסקט'] },
  { first: 'עלי', then: ['דפנה'] },
  { first: 'עלה', then: ['דפנה'] },
  { first: 'מקל', then: ['קינמון'] },
  { first: 'מקלות', then: ['קינמון'] },
  { first: 'שום', then: ['גבישי'] },
  { first: 'כוסברה', then: ['טחונה', 'יבשה'] },
  { first: 'גרגירי', then: ['פלפל', 'כוסברה'] },
];

/**
 * מצרכים שכמעט תמיד יש בבית, ולכן אף פעם לא "חסרים".
 * בודקים את השם המלא: "שמנת" היא לא "שמן", ו"פלפל אדום" הוא ירק.
 */
const STAPLES: Basic[] = [
  ...SPICES,
  { first: 'מים' },
  { first: 'שמן' },
  { first: 'סוכר', then: ['לבן', 'רגיל', 'דק'], alone: true },
  { first: 'קמח', then: ['לבן', 'רגיל'], alone: true },
];

function isOneOf(list: Basic[], name: string): boolean {
  const [first = '', second] = normalize(name).split(' ');
  return list.some((s) => {
    if (first !== normalize(s.first)) return false;
    if (!s.then) return true;
    return second === undefined ? !!s.alone : s.then.map(normalize).includes(second);
  });
}

export const isStapleName = (name: string): boolean => isOneOf(STAPLES, name);
export const isSpiceName = (name: string): boolean => isOneOf(SPICES, name);

/** שורה של מצרך שכמעט תמיד יש בבית: מלח, שמן, סוכר, קמח, תבלינים */
export const isPantryBasic = (line: string): boolean => isStapleName(splitIngredient(line).name);

/** המילים שמזהות את המצרך: מילה אחת, או שתיים בשם מורכב ("רסק עגבניות") */
export function ingredientWords(name: string): string {
  const words = name.trim().split(/\s+/);
  if (/^תפוחי?$/.test(words[0])) return words[1] === 'אדמה' ? 'תפוחי אדמה' : 'תפוח';
  if (words.some((w) => w === 'דג' || w === 'דגים')) return 'דג';
  return COMPOUND_HEADS.has(words[0]) && words[1] ? `${words[0]} ${words[1]}` : (words[0] ?? '');
}

/** "ביצים" ← "ביצה". שם מורכב ("כנפי עוף", "עלי דפנה") אומרים תמיד ברבים */
const single = (words: string): string => (/^תפוחי אדמה/.test(words) || !COMPOUND_HEADS.has(words.split(' ')[0]) ? adjustUnit(words, 1) : words);

/** מפתח השוואה למצרך: ביחיד, בלי סיומות רבים/נקבה */
export function ingredientKey(name: string): string {
  const words = normalize(single(ingredientWords(name))).split(' ');
  if (words.length > 1) return words.join(' ');
  const first = (words[0] ?? '').replace(/([יו])\1/g, '$1'); // "עגבניה" = "עגבנייה"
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
      const label = single(ingredientWords(name));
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

/** מי שיש לה לימון, יש לה גם מיץ לימון */
const PARTS_OF: [string, string[]][] = [
  ['לימון', ['מיץ לימון', 'גרידת לימון']],
  ['תפוז', ['מיץ תפוזים', 'גרידת תפוז']],
  ['ביצה', ['חלמונים', 'חלבונים']],
];

/** מתכונים שאפשר להכין עם מה שיש – הכי מתאימים קודם */
export function matchPantry(recipes: Recipe[], haveKeys: Iterable<string>): PantryMatch[] {
  const have = new Set(haveKeys);
  for (const [whole, parts] of PARTS_OF) if (have.has(ingredientKey(whole))) parts.forEach((p) => have.add(ingredientKey(p)));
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

/** "ביצים" ו"עגבניות" נשמעים טבעי יותר מ"ביצה" כשמסמנים מה יש בבית */
const SAID_IN_PLURAL = new Set(['ביצה', 'עגבנייה', 'מלפפון', 'תפוח', 'חציל', 'קישוא', 'פלפל', 'גזר']);
export const spokenLabel = (label: string): string => (SAID_IN_PLURAL.has(label) ? adjustUnit(label, 2) : label === 'תפוח אדמה' ? 'תפוחי אדמה' : label);

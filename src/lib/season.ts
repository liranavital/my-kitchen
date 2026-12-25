/** מה מתאים לעונה, לפי לוח השנה בארץ */
import type { Recipe } from '../types';
import { mentions } from './ingredientName';
import { isHeaderLine } from './scale';

export type Season = 'winter' | 'summer' | 'between';

export function seasonOf(date: Date): Season {
  const m = date.getMonth() + 1;
  if (m === 12 || m <= 2) return 'winter';
  if (m >= 6 && m <= 9) return 'summer';
  return 'between';
}

/** תוצרת שיש לה עונה ברורה: שם המצרך, והחודשים שבהם הוא במיטבו */
const PRODUCE: { name: string; label: string; months: number[] }[] = [
  { name: 'תותים', label: 'תותים', months: [12, 1, 2, 3] },
  { name: 'תפוזים', label: 'תפוזים', months: [12, 1, 2, 3] },
  { name: 'ארטישוק', label: 'ארטישוק', months: [2, 3, 4] },
  { name: 'כרוב', label: 'כרוב', months: [11, 12, 1, 2, 3] },
  { name: 'סלק', label: 'סלק', months: [11, 12, 1, 2, 3] },
  { name: 'חציל', label: 'חצילים', months: [6, 7, 8, 9, 10] },
  { name: 'קישוא', label: 'קישואים', months: [5, 6, 7, 8, 9] },
  { name: 'אפרסק', label: 'אפרסקים', months: [6, 7, 8] },
  { name: 'ענבים', label: 'ענבים', months: [7, 8, 9] },
  { name: 'אבטיח', label: 'אבטיח', months: [6, 7, 8] },
  { name: 'רימון', label: 'רימונים', months: [9, 10, 11] },
  { name: 'דלעת', label: 'דלעת', months: [10, 11, 12, 1] },
];

/** ריבת תות היא לא תותים בעונה */
const PRESERVED = /ריבת|ריבה|קפוא|סירופ|יבש|שימור|רכז/;

const COZY = ['מרק', 'נזיד', 'חמין', 'תבשיל', 'קדירה', 'צלי', 'גולש', 'ממולא', 'סחלב', 'קוגל', 'פשטידה'];
/** מילה שלמה בלבד: "בבוקר" ו"קרם" הם לא "קר", ומרק "לימים קרים" הוא חם */
const COLD = /(?:^|\s)(?:קר|קרה|קרים|קרות)(?=\s|$)/;
const COLD_DAYS = /ימים קרים|יום קר/g;
const FRESH = ['סלט', 'גלידה', 'ארטיק', 'לימונדה', "גספצ'ו", 'אבטיח', 'צינית'];

const titled = (recipe: Recipe, words: string[]) => words.some((w) => mentions(recipe.title, w));
/** מנה קרה או קלילה */
export const isFresh = (recipe: Recipe): boolean => recipe.categories.includes('salads') || COLD.test(recipe.title.replace(COLD_DAYS, '')) || titled(recipe, FRESH);
/** מנה חמה שמחממת */
export const isCozy = (recipe: Recipe): boolean => !isFresh(recipe) && (recipe.categories.includes('soups') || titled(recipe, COZY));

/** תבשיל חם ביום של קיץ */
export const offSeason = (recipe: Recipe, date: Date): boolean => seasonOf(date) === 'summer' && isCozy(recipe);

/** התשובה תלויה רק במתכון ובחודש, ובמסך הבית שואלים אותה על כל הספר, לכל יום בשבוע */
const known = new WeakMap<Recipe, Map<number, string | null>>();

/** סיבה עונתית אמיתית למתכון, או null */
export function seasonalReason(recipe: Recipe, date: Date): string | null {
  let months = known.get(recipe);
  if (!months) known.set(recipe, (months = new Map()));
  let reason = months.get(date.getMonth());
  if (reason === undefined) months.set(date.getMonth(), (reason = findReason(recipe, date)));
  return reason;
}

function findReason(recipe: Recipe, date: Date): string | null {
  if (offSeason(recipe, date)) return null;
  const month = date.getMonth() + 1;
  // רק מה שהמתכון באמת עליו: המצרכים הראשונים. קישוא אחד במרק עוף הוא לא סיבה
  const fresh = [recipe.title, ...recipe.ingredients.filter((line) => !isHeaderLine(line)).slice(0, 2)].filter((line) => !PRESERVED.test(line));
  const inSeason = PRODUCE.find((p) => p.months.includes(month) && fresh.some((line) => mentions(line, p.name)));
  if (inSeason) return `עכשיו העונה של ${inSeason.label}`;
  const season = seasonOf(date);
  if (season === 'winter' && isCozy(recipe)) return 'מחמם את הבית בחורף';
  if (season === 'summer' && isFresh(recipe)) return 'קליל לימים חמים';
  return null;
}

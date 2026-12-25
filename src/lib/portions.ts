/**
 * מה שהיא קבעה למתכון לקראת הבישול: כמה מנות, ואילו מצרכים כבר הוציאה.
 * נשמר בטלפון. אחרת מי שבחרה 8 מנות וקנתה לפיהן הייתה חוזרת מהסופר לכמויות של 4.
 */
import type { Recipe } from '../types';
import { formatQuantity } from './scale';

/** "4 מנות", אבל "מנה אחת" */
export const servingsText = (n: number): string => (n === 1 ? 'מנה אחת' : n === 0.5 ? 'חצי מנה' : `${formatQuantity(n)} מנות`);
/** "ל-4 מנות", "למנה אחת" */
export const forServings = (n: number): string => (n === 1 || n === 0.5 ? `ל${servingsText(n)}` : `ל-${servingsText(n)}`);

type Written = Pick<Recipe, 'servings' | 'servingsGuessed'>;

/** כמה מכינים עכשיו: "8 מנות". כשלא כתוב כמה מנות יוצאות לא ממציאים מספר, ואומרים רק "כמות כפולה". ריק: כמו במתכון */
export function amountText(recipe: Written, servings: number): string {
  if (!recipe.servingsGuessed) return servingsText(servings);
  const times = servings / recipe.servings;
  if (times === 1) return '';
  return times === 0.5 ? 'חצי כמות' : times === 2 ? 'כמות כפולה' : `פי ${formatQuantity(times)} מהמתכון`;
}
/** לכמה מתאימות הכמויות שכתובות במתכון עצמו */
export const writtenFor = (recipe: Written): string => (recipe.servingsGuessed ? 'כמו במתכון המקורי' : forServings(recipe.servings));

interface Portion {
  servings?: number;
  /** "3:2 ביצים": מקום ברשימה ומה שכתוב בו, כי אותה שורה יכולה לחזור פעמיים */
  ticks?: string[];
  at: number;
  ticksAt?: number;
}

const KEY = 'mk:portions';
const HOUR = 60 * 60 * 1000;
/** קונים ביום רביעי ומבשלים ביום שישי */
const KEEP_SERVINGS = 4 * 24 * HOUR;
/** מה שהוצא מהמקרר שייך לבישול של היום */
const KEEP_TICKS = 14 * HOUR;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function read(storage: Store, now: number): Record<string, Portion> {
  try {
    const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '{}');
    if (!saved || typeof saved !== 'object') return {};
    return Object.fromEntries(Object.entries(saved as Record<string, Partial<Portion> | null>).filter((e): e is [string, Portion] => typeof e[1]?.at === 'number' && now - e[1].at < KEEP_SERVINGS));
  } catch {
    return {};
  }
}

function write(id: string, change: Partial<Portion>, now: number, storage: Store) {
  try {
    const all = read(storage, now);
    storage.setItem(KEY, JSON.stringify({ ...all, [id]: { ...all[id], ...change, at: now } }));
  } catch {
    /* הבחירה עדיין על המסך, רק לא תיזכר אחרי סגירה */
  }
}

/** כמה מנות נבחרו לכל מתכון */
export function savedServings(now = Date.now(), storage: Store = localStorage): Record<string, number> {
  return Object.fromEntries(Object.entries(read(storage, now)).flatMap(([id, p]) => (typeof p.servings === 'number' && p.servings > 0 ? [[id, p.servings]] : [])));
}

/** undefined: כמו במתכון. אז זו לא בחירה, ואם היא תשנה את המנות במתכון עצמו הכמויות יתאימו אליו */
export const saveServings = (id: string, servings: number | undefined, now = Date.now(), storage: Store = localStorage) => write(id, { servings }, now, storage);

const tickOf = (line: string, i: number) => `${i}:${line}`;

/** המקומות ברשימה שסומנו. שורה שהשתנתה מאז היא כבר לא אותו מצרך */
export function savedTicks(id: string, ingredients: string[], now = Date.now(), storage: Store = localStorage): Set<number> {
  const { ticks, ticksAt = 0 } = read(storage, now)[id] ?? {};
  if (!Array.isArray(ticks) || now - ticksAt >= KEEP_TICKS) return new Set();
  return new Set(ingredients.flatMap((line, i) => (ticks.includes(tickOf(line, i)) ? [i] : [])));
}

export const saveTicks = (id: string, ingredients: string[], ticked: ReadonlySet<number>, now = Date.now(), storage: Store = localStorage) =>
  write(id, { ticks: ingredients.map(tickOf).filter((_, i) => ticked.has(i)), ticksAt: now }, now, storage);

/** הבישול נגמר, ובפעם הבאה מתחילים מהתחלה */
export function clearPortion(id: string, now = Date.now(), storage: Store = localStorage) {
  write(id, { servings: undefined, ticks: undefined }, now, storage);
}

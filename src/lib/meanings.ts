/**
 * מילים של יום-יום שלא כתובות במתכון, אבל ברור למה הן מתכוונות: "משהו מתוק" הוא קינוח.
 * רשימה קצרה בכוונה: רק מה שאי אפשר להבין אחרת.
 */
import type { CategoryId, Recipe } from '../types';
import { normalize } from './normalize';
import { isCozy, isFresh } from './season';
import { fold } from './words';

const inCategory = (r: Recipe, ...ids: CategoryId[]) => r.categories.some((c) => ids.includes(c));
const tagged = (r: Recipe, ...tags: string[]) => r.tags.some((t) => tags.includes(t));
const within = (r: Recipe, minutes: number) => r.prepMinutes + r.cookMinutes > 0 && r.prepMinutes + r.cookMinutes <= minutes;

const MEAT = /(^| )(עופ|בשר|כרעי|כרעיימ|שוקיימ|כנפיימ|פרגית|פרגיות|הודו|נקניקיות|קבב|כבד|טלה|המבורגר|אנטריקוט|אסאדו)( |$)/;
const DAIRY = /(^| )(חלב|חמאה|גבינה|גבינת|גבינות|שמנת|יוגורט|קוטג|מוצרלה|פרמזנ|ריקוטה|מסקרפונה)( |$)/;
const DAIRY_LOOKALIKE = /(חלב|שמנת|גבינת|חמאת) (סויה|שקדימ|קוקוס|אורז|שיבולת|בוטנימ|צמחית)/g;
const contains = (r: Recipe, food: RegExp) => food.test(normalize(r.ingredients.join(' ')).replace(DAIRY_LOOKALIKE, ''));

const isHoliday = (r: Recipe) => inCategory(r, 'holidays') || !!r.occasions?.some((o) => o !== 'shabbat');

const LIST: [words: string, fits: (r: Recipe) => boolean][] = [
  ['מתוק מתוקה מתוקים מתוקות ממתק הולדת יומולדת', (r) => inCategory(r, 'desserts')],
  ['חג לחג חגים', isHoliday],
  ['חגיגי חגיגית חגיגיים חגיגיות', (r) => isHoliday(r) || tagged(r, 'לאירוח')],
  ['אורחים לאורחים', (r) => tagged(r, 'לאירוח')],
  ['ילדים לילדים נכדים לנכדים', (r) => tagged(r, 'הילדים אוהבים')],
  ['קל קלה קלים קלות פשוט פשוטה', (r) => tagged(r, 'קל', 'מהיר') || within(r, 30)],
  ['מהיר מהירה מהר זריז זריזה', (r) => tagged(r, 'מהיר') || within(r, 30)],
  ['חם חמה חמים מחמם', (r) => isCozy(r)],
  ['קר קרה קרים קריר מרענן קליל קלילה', (r) => isFresh(r)],
  ['בשרי בשרית', (r) => tagged(r, 'בשרי') || (!tagged(r, 'פרווה', 'חלבי') && contains(r, MEAT))],
  ['חלבי חלבית', (r) => tagged(r, 'חלבי') || (!tagged(r, 'פרווה', 'בשרי') && contains(r, DAIRY))],
];

const MEANINGS = new Map(LIST.flatMap(([words, fits]) => fold(normalize(words)).split(' ').map((w) => [w, fits] as const)));

/** למה מתכוונת המילה, או undefined למילה רגילה. "וקל" הוא "קל" */
export const meaningOf = (word: string): ((r: Recipe) => boolean) | undefined => MEANINGS.get(word) ?? (word[0] === 'ו' ? MEANINGS.get(word.slice(1)) : undefined);

/** כשעוד מקלידים: "מתו" בדרך ל"מתוק" */
export function meaningFrom(start: string): ((r: Recipe) => boolean) | undefined {
  if (start.length < 3) return undefined;
  for (const [word, fits] of MEANINGS) if (word.startsWith(start)) return fits;
  return undefined;
}

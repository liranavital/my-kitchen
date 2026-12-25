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

const FISH = /(^| )(דג|דגימ|דגי|סלמונ|טונה|אמנונ|מושט|בקלה|מוסר|לברק|דניס|נסיכת|פורל|קרפיונ|סרדינימ|אנשובי|הרינג)( |$)/;
const EGGS = /(^| )(ביצה|ביצימ|חלמונ|חלמונימ|חלבונ|חלבונימ|מיונז|ביצי)( |$)/;
const known = (r: Recipe) => r.ingredients.length > 0;
const without = (r: Recipe, ...foods: RegExp[]) => known(r) && !tagged(r, 'בשרי') && !foods.some((food) => contains(r, food));

const MORNING = /(^| )(חביתה|חביתת|שקשוקה|פנקייק|פנקייקימ|דייסה|דייסת|גרנולה|טוסט|בלינצס|מאפינס|לחמניות|קרואסונ|קרואסונימ)( |$)/;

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
  ['בוקר לבוקר בבוקר בראנץ', (r) => MORNING.test(normalize(r.title))],
  // בערב אוכלים קל: לא קינוח, לא מטבל, ולא משהו שעומד שעתיים על האש
  ['ערב לערב', (r) => inCategory(r, 'mains', 'salads', 'soups') && !inCategory(r, 'sides') && within(r, 45)],
  ['שישי', (r) => !!r.occasions?.includes('shabbat')],
  ['צהריים לצהריים עיקרית עיקריות', (r) => inCategory(r, 'mains')],
  ['ראשונה ראשונות', (r) => inCategory(r, 'salads', 'soups')],
  ['כיבוד', (r) => inCategory(r, 'desserts')],
  ['דג דגים', (r) => contains(r, FISH)],
  ['צמחוני צמחונית צמחוניים צמחוניות', (r) => without(r, MEAT, FISH)],
  ['טבעוני טבעונית טבעוניים טבעוניות', (r) => without(r, MEAT, FISH, DAIRY, EGGS, /(^| )דבש( |$)/)],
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

/** אוכל שיש לו כמה שמות. "בלי חלב" הוא גם בלי גבינה, ו"בלי ביצים" הוא גם בלי מיונז */
const FAMILIES: [words: string, food: RegExp][] = [
  ['חלב מוצרי גבינה חלבי', DAIRY],
  ['בשר בשרי עוף', MEAT],
  ['דג דגים', FISH],
  ['ביצה ביצים', EGGS],
];
const FAMILY = new Map(FAMILIES.flatMap(([words, food]) => normalize(words).split(' ').map((w) => [w, food] as const)));
export const hasFood = (word: string): ((r: Recipe) => boolean) | undefined => {
  const food = FAMILY.get(word);
  return food && ((r) => contains(r, food));
};

/** שמות אחרים לאותו מאכל. משתמשים בהם רק כשאין בספר מה שהיא כתבה */
const SAYINGS: [RegExp, string][] = [
  [/(^| )כדורי בשר(?= |$)/, '$1קציצות'],
  [/(^| )ל?(צולנט|צאלנט)(?= |$)/, '$1חמינ'],
  [/(^| )(ספגטי|מקרוני|מקרונימ|נודלס|פנה|פטוציני|לינגויני)(?= |$)/, '$1פסטה'],
  [/(^| )(ליד הקפה|לקפה|עמ הקפה)(?= |$)/, '$1מתוק'],
  [/(^| )(תפודימ|תפוד)(?= |$)/, '$1תפוחי אדמה'],
];
export const otherName = (query: string): string | null => {
  const other = SAYINGS.reduce((q, [said, name]) => q.replace(said, name), query);
  return other === query ? null : other;
};

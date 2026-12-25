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

const DRINK = /(^| )(לימונענע|לימונדה|מיצ|תה|קפה|שייק|סחלב|משקה|פונצ)( |$)/;

const LIST: [words: string, fits: (r: Recipe) => boolean][] = [
  ['מתוק מתוקה מתוקים מתוקות ממתק הולדת יומולדת אחרונה אחרונות', (r) => inCategory(r, 'desserts')],
  ['חג לחג חגים בחג', isHoliday],
  ['חגיגי חגיגית חגיגיים חגיגיות', (r) => isHoliday(r) || tagged(r, 'לאירוח')],
  ['אורחים לאורחים', (r) => tagged(r, 'לאירוח')],
  ['ילדים לילדים נכדים לנכדים', (r) => tagged(r, 'הילדים אוהבים')],
  ['קל קלה קלים קלות פשוט פשוטה', (r) => tagged(r, 'קל', 'מהיר') || within(r, 30)],
  ['מהיר מהירה מהירים מהירות מהר זריז זריזה', (r) => tagged(r, 'מהיר') || within(r, 30)],
  ['חם חמה חמים מחמם מחממת חורף לחורף בחורף חורפי חורפית', (r) => isCozy(r)],
  ['קר קרה קרים קריר מרענן קליל קלילה קיץ לקיץ בקיץ קיצי קיצית', (r) => isFresh(r)],
  ['חולה חולים צינון שפעת', (r) => inCategory(r, 'soups')],
  ['בריא בריאה בריאים', (r) => inCategory(r, 'salads', 'soups')],
  ['מלוח מלוחה מלוחים', (r) => inCategory(r, 'baking') && !inCategory(r, 'desserts')],
  ['לשתות שתייה משקה משקאות', (r) => DRINK.test(normalize(r.title))],
  ['בשרי בשרית', (r) => tagged(r, 'בשרי') || (!tagged(r, 'פרווה', 'חלבי') && contains(r, MEAT))],
  ['בוקר לבוקר בבוקר בראנץ', (r) => MORNING.test(normalize(r.title))],
  // בערב אוכלים קל: לא קינוח, לא מטבל, ולא משהו שעומד שעתיים על האש
  ['ערב לערב בערב הערב להערב', (r) => inCategory(r, 'mains', 'salads', 'soups') && !inCategory(r, 'sides') && within(r, 45)],
  ['שישי', (r) => !!r.occasions?.includes('shabbat')],
  ['צהריים לצהריים בצהריים עיקרית עיקריות', (r) => inCategory(r, 'mains')],
  ['ראשונה ראשונות', (r) => inCategory(r, 'salads', 'soups')],
  ['כיבוד', (r) => inCategory(r, 'desserts')],
  ['דג דגים', (r) => contains(r, FISH)],
  ['צמחוני צמחונית צמחוניים צמחוניות', (r) => without(r, MEAT, FISH)],
  ['טבעוני טבעונית טבעוניים טבעוניות', (r) => without(r, MEAT, FISH, DAIRY, EGGS, /(^| )דבש( |$)/)],
  ['חלבי חלבית', (r) => tagged(r, 'חלבי') || (!tagged(r, 'פרווה', 'בשרי') && contains(r, DAIRY))],
];

const MEANINGS = new Map(LIST.flatMap(([words, fits]) => fold(normalize(words)).split(' ').map((w) => [w, fits] as const)));

/** ב' ול' יורדות רק ממילה ארוכה: "לחולה" הוא "חולה", אבל "בקר" הוא לא "קר" ו"לחמים" הם לא "חמים" */
const LEAD = /^(?:[ושה]|[לב](?=.{4})(?!חמימ|קרימ))/;
/** למה מתכוונת המילה, או undefined למילה רגילה. "וקל", "שקל" ו"הקל" הם "קל" */
export const meaningOf = (word: string): ((r: Recipe) => boolean) | undefined => MEANINGS.get(word) ?? MEANINGS.get(word.replace(LEAD, ''));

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

const DISHES = 'שניצל|שניצלימ|עופ|בשר|דג|דגימ|קציצות|צלי|סטייק|גולש|קבב|קבבימ|המבורגר|נקניקיות|אסאדו|כבד|סלמונ';
/**
 * צירופים שהמילים שלהם לבד מטעות: "ליל שבת" הוא שבת, "יום קר" מבקש דבר חם,
 * ו"תוספת לשניצל" היא תוספת ולא שניצל. עובדים על טקסט אחרי normalize ו-fold.
 */
const SPOKEN: [RegExp, string][] = [
  // במילה של שלוש אותיות words.ts לא מוריד ב' ("בשרי" הוא לא "שרי"), ולכן כאן בשמות
  [/(^| )ב(שבת|פסח|מרק|סלט|עופ|אורז|סיר)(?= |$)/g, '$1$2'],
  [new RegExp(`(^| )(?:תוספ(?:ת|ות) (?:ל|עמ |ליד |של )|(?:ליד|לצד) |מה (?:מגישימ|הולכ|מתאימ|מכינימ|שמימ|אוכלימ) (?:עמ |ליד |לצד |ל))ה?(?:${DISHES})(?= |$)`), '$1תוספות'],
  [/(^| )[לב]?(?:ליל|ערב) (?=ה?(?:שבת|שישי|חג|סדר|פסח|ראש|כיפור|יומ כיפור|סוכות|חנוכה|פורימ|שבועות)(?: |$))/g, '$1'],
  [/(^| )[לב]?(?:יומ )?שישי ב?(?:ערב|לילה)(?= |$)/, '$1שישי'],
  [/(^| )[לב]?ה?סדר(?= |$)/, '$1פסח'],
  [/(^| )[לב]?(?:סופ ה?שבוע|סופש)(?= |$)/, '$1שבת'],
  [/(^| )[לב]?אמצע ה?שבוע(?= |$)/, '$1קל'],
  [/(^| )[לב]?(?:יומ|ימימ|ערב|ערבימ)[ ~](?:קר|קרימ|גשומ|גשומימ|סגריר)(?= |$)/, '$1חורפ'],
  [/(^| )[לב]?(?:יומ|ימימ|ערב|ערבימ) (?:חמ|חמימ|שרבי|חמסינ)(?= |$)/, '$1קיצ'],
  [/(^| )[לב]?(?:יומ|ימי) (?:ראשונ|שני|שלישי|רביעי|חמישי|חול|רגיל)(?= |$)/, '$1'],
];
export const spoken = (query: string): string => SPOKEN.reduce((q, [said, meant]) => q.replace(said, meant), query);

/** שמות אחרים לאותו מאכל. משתמשים בהם רק כשאין בספר מה שהיא כתבה */
const SAYINGS: [RegExp, string][] = [
  [/(^| )כדורי בשר(?= |$)/, '$1קציצות'],
  [/(^| )ל?(צולנט|צאלנט)(?= |$)/, '$1חמינ'],
  [/(^| )(ספגטי|מקרוני|מקרונימ|נודלס|פנה|פטוציני|לינגויני)(?= |$)/, '$1פסטה'],
  [/(^| )(ליד ה?קפה|לקפה|עמ ה?קפה|ליד ה?תה|לתה|עמ ה?תה)(?= |$)/, '$1מתוק'],
  [/(^| )(תפודימ|תפוד)(?= |$)/, '$1תפוחי אדמה'],
  [/(^| )(?:ל?יומ )?ה?עצמאות(?= |$)/, '$1מנגל'],
];
export const otherName = (query: string): string | null => {
  const other = SAYINGS.reduce((q, [said, name]) => q.replace(said, name), query);
  return other === query ? null : other;
};

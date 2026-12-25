/** ניחוש סוג המתכון מהשם, ואם השם לא עוזר אז מהמצרכים. רק הצעה: בטופס אפשר לשנות */
import type { CategoryId } from '../types';
import { normalize } from './search';

/** הסדר חשוב: "סלט פסטה" הוא סלט, "עוגת גזר" היא קינוח, ו"מרק עוף" הוא מרק */
const BY_TITLE: [CategoryId, string][] = [
  ['soups', 'מרק מרקים מינסטרונה גספצו חמוסטה ציר'],
  ['salads', 'סלט סלטים סלטי חומוס טחינה מטבל ממרח חמוצים קולסלאו טבולה'],
  ['baking', 'לחם לחמניות לחמניה לחמנייה חלה חלות פיתה פיתות פוקאצה פיצה בורקס בורקסים פשטידה פשטידת קיש מאפה מאפי מאפים גחנון מלוואח בייגל גבטה לחוח קרקרים מאפינס'],
  ['desserts', 'עוגה עוגת עוגות עוגיות עוגיה עוגייה קינוח מוס גלידה בראוניז טירמיסו פאי טארט שוקולד קרמבו פודינג מלבי פנקוטה רוגלך שטרודל סופגניות סופגניה סופגנייה וופל פנקייק פנקייקים קרפ קרפים ריבה ריבת מרציפן אלפחורס קאפקייקס'],
  ['sides', 'אורז פירה תפוחי תפוד תפודים קוסקוס פתיתים קינואה בורגול אנטיפסטי ציפס תוספת'],
  ['mains', 'עוף פרגית פרגיות בשר דג דגים סלמון קציצות קציצה שניצל קבב המבורגר צלי גולש חמין פסטה לזניה ספגטי שקשוקה תבשיל קדירה מוקפץ ממולאים קובה נתחי אסאדו כבד טופו'],
];
const HOLIDAY = 'סופגניות סופגניה סופגנייה לביבות לביבה לטקס אוזני אזני חרוסת קניידלך מצה לקח';

const words = (list: string) => new Set(list.split(' ').map(normalize));
const TITLES = BY_TITLE.map(([id, list]) => [id, words(list)] as const);
const HOLIDAYS = words(HOLIDAY);
const PREFIX = normalize('ו ה ב ל כ').split(' ');

/** האם אחת המילים בטקסט נמצאת ברשימה, גם עם אות שימוש אחת לפניה ("ברוטב", "ועוגה") */
const hasWord = (text: string, list: Set<string>) => normalize(text).split(' ').some((w) => list.has(w) || (w.length > 3 && PREFIX.includes(w[0]) && list.has(w.slice(1))));

export function guessCategories(title: string, ingredients: string[] = []): CategoryId[] | undefined {
  const main = TITLES.find(([, list]) => hasWord(title, list))?.[0] ?? guessFromIngredients(ingredients);
  const holiday = hasWord(title, HOLIDAYS);
  if (holiday) return main && main !== 'baking' ? [main, 'holidays'] : ['holidays'];
  return main && [main];
}

function guessFromIngredients(ingredients: string[]): CategoryId | undefined {
  const text = normalize(ingredients.join(' '));
  const has = (re: RegExp) => re.test(text);
  if (has(/(^| )(עופ|פרגית|פרגיות|בשר|סלמונ|דג|הודו)( |$)/)) return 'mains';
  if (has(/קמח/) && has(/סוכר/) && has(/שוקולד|וניל|אבקת סוכר|קקאו/)) return 'desserts';
  if (has(/קמח/) && has(/שמרימ/)) return 'baking';
  return undefined;
}

/** ניחוש סוג המתכון מהשם, ואם השם לא עוזר אז מהמצרכים. רק הצעה: בטופס אפשר לשנות */
import type { CategoryId } from '../types';
import { normalize } from './normalize';

/**
 * בעברית המאכל נאמר ראשון, ולכן המילה הראשונה שמכירים קובעת: "עוגיות טחינה" הן קינוח, "סלט פסטה" הוא סלט,
 * ו"קציצות במרק" הן עיקרית. כשמילה מופיעה בשתי רשימות, הרשימה הראשונה קובעת.
 */
const BY_TITLE: [CategoryId, string][] = [
  ['soups', 'מרק מרקים מינסטרונה גספצו חמוסטה ציר'],
  ['salads', 'סלט סלטים סלטי חומוס טחינה מטבל ממרח חמוצים כבוש כבושה כבושים קולסלאו טבולה טאבולה מטבוחה גוואקמולי לאבנה צזיקי איקרא פטוש סחוג עמבה מסבחה פול איולי פסטו'],
  ['baking', 'לחם לחמניות לחמניה לחמנייה חלה חלות פיתה פיתות פוקאצה פוקצה פיצה בורקס בורקסים פשטידה פשטידת קיש מאפה מאפי מאפים גחנון מלוואח מלאווח קובנה בייגל בייגלה באגט גבטה לחוח קרקרים טוסט טוסטים גריסיני קרואסון קרואסונים לחמעגון לחמגון סמבוסק מאפינס בורקיטס סיגרים'],
  ['desserts', 'עוגה עוגת עוגות עוגיות עוגיה עוגייה קינוח מוס גלידה גלידת סחלב בסבוסה גרנולה בראוניז טירמיסו פאי טארט שוקולד קרמבו פודינג מלבי פנקוטה רוגלך שטרודל סופגניות סופגניה סופגנייה וופל פנקייק פנקייקים קרפ קרפים ריבה ריבת מרציפן אלפחורס קאפקייקס סופלה פבלובה רולדה רולדת טורט חלבה קוקוסים קומפוט ארטיק ארטיקים שניט ברולה קצפת טראפלס מעמול בלינצס קראנץ בבקה קרמבל טרייפל מרנג מקרון מדלן קנאפה כנאפה בקלאווה דונאטס מקרוד מופלטה ספינג ספינגים'],
  ['mains', 'עוף פרגית פרגיות בשר דג דגים סלמון קציצות קציצה שניצל קבב המבורגר צלי גולש חמין פסטה לזניה ספגטי שקשוקה תבשיל קדירה מוקפץ ממולאים קובה נתחי אסאדו כבד טופו מפרום מקלובה אושפלאו סינייה סיניה פלאפל רועים בולונז פריקסה חריימה צולנט טונה נקניקיות סטייק שווארמה הודו גפילטע חביתה חביתת ביצים לזנייה ממולא ממולאות ריזוטו נודלס קארי מוסקה ניוקי רביולי קנלוני פאייה סביח שישליק עראיס קרפלך טבית'],
  ['sides', 'אורז פירה תפוחי תפוד תפודים קוסקוס פתיתים קינואה בורגול אנטיפסטי ציפס תוספת שעועית אפונה תירס כרובית ברוקולי פטריות בטטה בטטות קטניות גזר כרוב מגדרה ירקות קוגל במיה לוביה עדשים חציל חצילים תרד סלק ארטישוק לימונדה לימונענע שייק תה'],
];
const HOLIDAY = 'סופגניות סופגניה סופגנייה לביבות לביבה לטקס אוזני אזני חרוסת קניידלך מצה לקח גפילטע';

const words = (list: string) => list.split(' ').map(normalize);
/** סוג המתכון לפי מילה */
const KIND = new Map(BY_TITLE.flatMap(([id, list]) => words(list).map((w) => [w, id] as const)).reverse());
const HOLIDAYS = new Set(words(HOLIDAY));
const PREFIX = normalize('ו ה ב ל כ').split(' ');
/** צורה שיכולה להיות גם מתוקה וגם מלוחה. מה שבפנים קובע: "פאי תפוחים", "טארט בצל", "רולדת בשר" */
const EITHER = new Set(words('פאי טארט רולדה רולדת סופלה'));
const SAVORY = new Set(words('בצל בצלים עגבניות תרד מנגולד כרישה חצילים קישואים גבינות'));
/** שם כללי שלא אומר מה זה: "ממרח שוקולד", "ציפוי שוקולד" */
const VAGUE = new Set(words('ממרח מטבל'));
/** כדורים של דבר מתוק הם קינוח: "כדורי תמרים", "כדורי קוקוס". "כדורי בשר" לא */
const SWEET_BALLS = /^כדורי (?:ה?(?:שוקולד|תמרימ|קוקוס|טחינה|חלבה|אגוז|אגוזימ|שקדימ|גרנולה|שיבולת|לוטוס|בוטנימ|פיסטוק|מרציפנ|אוראו|נוטלה))(?: |$)/;

/** המילה עצמה, וגם בלי אות שימוש אחת לפניה ("ברוטב", "ועוגה") */
const formsOf = (w: string) => (w.length > 3 && PREFIX.includes(w[0]) ? [w, w.slice(1)] : [w]);
const lookUp = <T,>(w: string, find: (form: string) => T | undefined) => formsOf(w).map(find).find((x) => x !== undefined);

/**
 * תוספת היא גם מה שמוסיפים לעיקרית, ולכן היא מחכה: "תפוחי אדמה עם עוף" הם עיקרית.
 * ומילה עם ל' היא למה זה מיועד, ולא מה זה: "תוספת לעוף", "בצק לפיצה".
 */
function guessFromTitle(title: string): CategoryId | undefined {
  if (SWEET_BALLS.test(normalize(title))) return 'desserts';
  const known = normalize(title)
    .split(' ')
    .map((word) => ({ word, kind: lookUp(word, (form) => KIND.get(form)), aimed: word.startsWith('ל') && !KIND.has(word) }));
  const kinds = known.filter((k) => k.kind);
  const dish = kinds.find((k) => !k.aimed && k.kind !== 'sides') ?? kinds.find((k) => !k.aimed) ?? kinds[0];
  if (!dish) return undefined;
  const inside = kinds.filter((k) => k !== dish).map((k) => k.kind);
  if (VAGUE.has(dish.word) && inside.includes('desserts')) return 'desserts';
  if (EITHER.has(dish.word) && inside.includes('mains')) return 'mains';
  if (EITHER.has(dish.word) && (inside.includes('sides') || known.some((k) => SAVORY.has(k.word)))) return 'baking';
  return dish.kind;
}

export function guessCategories(title: string, ingredients: string[] = []): CategoryId[] | undefined {
  const main = guessFromTitle(title) ?? guessFromIngredients(ingredients);
  const holiday = normalize(title).split(' ').some((w) => formsOf(w).some((f) => HOLIDAYS.has(f)));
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

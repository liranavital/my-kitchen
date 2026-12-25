/**
 * מתכון שנכתב ברצף או הוכתב בקול: בלי שורות, ולפעמים גם בלי נקודות ופסיקים.
 * כאן רק חותכים אותו לשורות. לאן כל שורה שייכת מחליט smartPaste.
 * כשלא בטוחים לא חותכים: שורה ארוכה שאפשר לקרוא עדיפה על שתי שורות שבורות.
 */
import { COMPOUND_HEADS } from './ingredientName';
import { parseIngredient } from './scale';
import { plain as plainMarks, readUnit } from './units';

/** פעלים שפותחים שלב: "מערבבים", "לערבב", "ערבבו", "תערבבי", "מערבבת" */
const WRITTEN =
  'מערבבים|מערבבת|לערבב|ערבבו|ערבבי|תערבבי|מוסיפים|מוסיפה|להוסיף|הוסיפו|הוסיפי|תוסיפי|מבשלים|מבשלת|לבשל|בשלו|בשלי|תבשלי|אופים|אופה|לאפות|אפו|תאפי|מטגנים|מטגנת|לטגן|טגנו|טגני|תטגני|שמים|שמה|לשים|שימו|שימי|תשימי|' +
  'מחממים|מחממת|לחמם|חממו|חממי|תחממי|קוצצים|קוצצת|לקצוץ|קצצו|קצצי|תקצצי|חותכים|חותכת|לחתוך|חתכו|חתכי|תחתכי|פורסים|לפרוס|מקציפים|מקציפה|להקציף|הקציפו|יוצקים|ליצוק|שופכים|לשפוך|תשפכי|מוזגים|למזוג|' +
  'מניחים|להניח|הניחו|מגישים|להגיש|מכניסים|מכניסה|להכניס|הכניסו|הכניסי|תכניסי|משרים|להשרות|מקלפים|קולפים|לקלף|תקלפי|מתבלים|לתבל|משמנים|לשמן|מרפדים|לרפד|לשה|ללוש|לושו|מכסים|לכסות|תכסי|תשברי|תניחי|תתני|משאירים|להשאיר|' +
  'מחלקים|לחלק|מגלגלים|לגלגל|מצננים|לצנן|מקררים|לקרר|מסננים|לסנן|תסנני|טוחנים|לטחון|מבריקים|להבריק|מברישים|להבריש|שוטפים|לשטוף|מייבשים|לייבש|ממשיכים|להמשיך|מורידים|להוריד|מנמיכים|להנמיך|מגבירים|' +
  'מכבים|לכבות|מוציאים|להוציא|תוציאי|מעבירים|להעביר|מפזרים|לפזר|מורחים|למרוח|מצפים|לצפות|מגררים|לגרר|מועכים|למעוך|כותשים|לכתוש|סוגרים|לסגור|פותחים|לפתוח|ממלאים|למלא|מקפלים|לקפל|מרדדים|לרדד|קורצים|לקרוץ|' +
  'יוצרים|ליצור|עושים|לעשות|טובלים|לטבול|צולים|לצלות|מאדים|לאדות|מרתיחים|להרתיח|ממיסים|להמיס|בוזקים|מקפיאים|להקפיא|מתפיחים|להתפיח|נותנים|לתת|מחכים|לחכות|ממתינים|להמתין|מזליפים|טועמים|לטעום|' +
  'שוברים|לשבור|מפרידים|להפריד|הופכים|להפוך|ממליחים|להמליח|סוחטים|לסחוט|מכינים|להכין|מנפים|לנפות|בודקים|לבדוק|מסדרים|לסדר|זורקים|לזרוק|מקשטים|לקשט|קולים|לקלות|' +
  'מפוררים|לפורר|מרטיבים|להרטיב|טורפים|לטרוף|מגרדים|לגרד|מצמצמים|לצמצם|מרככים|לרכך|מזגגים|לזגג|משחימים|להשחים|מפרקים|לפרק|מהדקים|להדק|משטחים|לשטח|משלבים|לשלב|בוחשים|לבחוש|מפשירים|להפשיר|עוטפים|לעטוף|' +
  'חולטים|לחלוט|מרכיבים|להרכיב|מתחילים|להתחיל|מצפים|מקמחים|לקמח|מגלענים|לגלען|נועצים|לנעוץ|דוחסים|לדחוס|קושרים|לקשור|מטפטפים|לטפטף|מנגבים|לנגב|מסירים|להסיר|מחזירים|להחזיר|ממשיכה|מנערים|לנער|מייצבים|לייצב|' +
  'מקפיצים|להקפיץ|בוללים|לבלול|מעבדים|לעבד|מסובבים|לסובב|מנקבים|לנקב|דוקרים|לדקור|משחילים|להשחיל|מרסקים|לרסק|מסמיכים|להסמיך|חוצים|לחצות|שוטחים|לשטוח|חורצים|לחרוץ|שומרים|לשמור|מאחסנים|לאחסן|צורבים|לצרוב|' +
  'מרוקנים|לרוקן|מדללים|לדלל|מדליקים|להדליק|מערבלים|לערבל|מפלפלים|לפלפל|צובטים|לצבוט|מזלפים|לזלף|להזליף|בוצעים|לבצוע|קורעים|לקרוע|מקרמלים|לקרמל|מפעילים|להפעיל|מעצבים|מנקים|לנקות|סופגים|לספוג|מביאים|' +
  'כובשים|לכבוש|מעשנים|לעשן|שורפים|לשרוף|מכדררים|לכדרר|משפדים|לשפד|מודדים|למדוד|שוקלים|לשקול|מסיימים|לסיים|חוזרים|מאחדים|לאחד|מחברים|מתיזים|להתיז|מעמידים|להעמיד|משכיבים|להשכיב|מרימים|להרים|להגביר|לצקת|' +
  'מחוררים|לחורר|מרססים|לרסס|משפשפים|לשפשף|מצרפים|לצרף|מוחצים|למחוץ|מקצצים|לקצץ|מקרצפים|לקרצף|גורסים|לגרוס|מוהלים|למהול|מאדימים|להאדים|משרה|צולה|מנקה';
/**
 * צורות שהן גם מילה אחרת: "חלקי עוף", "אורז פרסי", "דרך מסנן", "לחם צרפתי", "הקציצות של מרים", "מיץ מחצי לימון".
 * גם מה שהאוכל עושה לבד ("הרוטב מסמיך", "הבצל הופך זהוב"), ומה שמספרים על המתכון ולא מתוכו ("הכנתי", "פיתחתי").
 */
const NOT_VERBS = new Set(['מסננת', 'מגררת', 'חלקי', 'חלקו', 'שברי', 'קפלי', 'תבלי', 'מלאי', 'מאד', 'הכנתי', 'עשיתי', 'העברתי', 'התחלתי', 'משטח', 'פרסי', 'שלבי', 'מסיר', 'משמן', 'פרקי', 'שמנו', 'קשרי', 'קמחי', 'תשמרי', 'שמרי', 'שמרתי', 'שמרו', 'מעבד', 'מעבדת', 'מפלפל', 'מקרמל', 'קרעי', 'מביאה', 'מביא', 'סיימתי', 'חוזרת', 'חוזר', 'מאחד', 'מחברת', 'מחבר', 'מצרפת', 'מצרף',
  'מחצי', 'סופג', 'סופגת', 'פלפלי', 'מרים', 'שוקל', 'שוקלת', 'שקלי', 'מעשן', 'מעשנת', 'צרפתי', 'כבשי', 'כובש', 'כובשת', 'שמני', 'מסנן', 'מקרר', 'מקפיא', 'מערבל', 'מרכיב', 'מרכיבה',
  'הופך', 'הופכת', 'משחים', 'משחימה', 'מאדימה', 'מסמיך', 'מסמיכה', 'מתחיל', 'מתחילה', 'נותן', 'שומר', 'שורף', 'שורפת', 'נעשה', 'נאפה', 'נצלה', 'נקלה', 'נכבה', 'תקלה', 'מדליק', 'מדליקה',
  'עבדי', 'עבדו', 'עבדתי', 'בדקתי', 'ביצעתי', 'פיתחתי', 'חיכיתי']);
const SOFT: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const HARD: Record<string, string> = Object.fromEntries(Object.entries(SOFT).map(([hard, soft]) => [soft, hard]));
const soft = (w: string) => w.replace(/[ךםןףץ]$/, (c) => SOFT[c]);
const hard = (w: string) => w.replace(/[כמנפצ]$/, (c) => HARD[c]);
/** מ"קולפים": "אני קולפת ומוסיפה", "אני קולף ומוסיף" */
function telling(v: string): string[] {
  const stem = v.slice(0, -2);
  return [stem + (/^מ.+י.$/.test(stem) ? 'ה' : 'ת'), ...(stem.length > 3 ? [hard(stem)] : [])];
}
/** מ"לקלף" ומ"להוסיף": "תקלפי", "תקלף", "קלפי", "קלפו", "נקלף", ומי שמספרת מה עשתה: "קילפתי והוספתי" */
function fromInfinitive(v: string): string[] {
  const causes = /^לה.*י.$/.test(v);
  const stem = v.slice(causes ? 2 : 1);
  if (stem.endsWith('ות')) {
    const root = stem.slice(0, -2);
    // בלי ציווי, כי "צלי" הוא מאכל
    return [`ת${root}י`, `ת${root}ו`, `ת${root}ה`, `נ${root}ה`, `${root}יתי`, `${root[0]}י${root.slice(1)}יתי`];
  }
  const root = soft(stem.length === 4 && stem[2] === 'ו' ? stem.slice(0, 2) + stem[3] : stem);
  const he = causes ? 'ה' : '';
  const past = causes ? root.slice(0, -2) + root.at(-1) : root.length === 3 && /[וי]/.test(root[1]) ? root[0] + root[2] : root;
  return [`ת${root}י`, `ת${root}ו`, `ת${stem}`, `נ${stem}`, `${he}${root}י`, `${he}${root}ו`, `${he}${past}תי`, ...(causes || past.length < 3 ? [] : [`${past[0]}י${past.slice(1)}תי`])];
}
const DERIVED = WRITTEN.split('|').flatMap((v) => (/^(?:לשה|לתת|לושו|לצקת)$/.test(v) ? [] : v.startsWith('ל') ? fromInfinitive(v) : v.endsWith('ים') ? telling(v) : []));
export const VERBS = [...new Set([...WRITTEN.split('|'), 'נתתי', ...DERIVED.filter((v) => !NOT_VERBS.has(v))])].join('|');
/** מילים שמחברות שלב לשלב, ונשארות עם הפועל שאחריהן */
const THEN = '(?:ואז|אז|אחר כך|ואחר כך|אחרי זה|ואחרי זה|קודם כל|קודם|בינתיים|בסוף|ובסוף)(?: (?:את|אני|אנחנו))?|(?:ו?את|ו?אני|ו?אנחנו)';
/** "מקרר שעה", "מקפיא חצי שעה" */
const COLD = '(?:מקרר|מקפיא|פריזר)(?=\\s+(?:שעה|שעתיים|חצי|לילה|\\d))';
/** "לתנור ל-40 דקות", "הכול לבלנדר", "הכול על אש גבוהה": הוראה בלי פועל. "לסיר:" הוא כותרת של חלק */
const INTO = 'ה?כו?ל\\s+(?:ביחד|יחד|בקערה|בסיר|בתבנית)|(?:ה?כו?ל\\s+)?(?:על אש|ל(?:תנור|מקרר|מקפיא|פריזר|בלנדר|מיקסר|סיר|מחבת|מיקרו|מיקרוגל|טוסטר|גריל)(?!\\s*:))';
/** "במחבת גדולה מטגנים 2 בצלים", "על אש קטנה מבשלים": המקום קודם, והפועל מיד אחריו */
const WHERE = '(?:ב(?:תוך )?(?:קערה|קערית|סיר|תבנית|מחבת|ווק|קומקום|תנור|מיקסר|בלנדר|צד|נפרד|כלי|צלחת|צנצנת)|על (?:אש|להבה))(?:\\s+(?!ו?(?:את|אני)\\s)[א-ת]+){0,2}?';
/** הבת שגרה בחו"ל שולחת לפעמים באנגלית */
const ENGLISH = '(?:[Aa]dd|[Mm]ix|[Ss]tir|[Bb]ake|[Cc]ook|[Bb]oil|[Ff]ry|[Ss]aut[eé]|[Ss]immer|[Hh]eat|[Pp]reheat|[Pp]our|[Cc]hop|[Cc]ut|[Ss]lice|[Ww]hisk|[Bb]eat|[Cc]ombine|[Ss]erve|[Pp]lace|[Pp]ut|[Rr]oast|[Dd]rain|[Kk]nead|[Cc]over|[Ss]prinkle|[Mm]ash|[Mm]elt|[Gg]rate|[Pp]eel|[Bb]lend|[Ff]old|[Rr]oll|[Ss]eason|[Ll]et|[Bb]ring|[Tt]ransfer|[Rr]emove|[Ss]pread|[Tt]oss|[Cc]ool|[Gg]rease|[Mm]arinate|[Ss]oak|[Rr]inse|[Tt]urn|[Uu]se|[Ll]eave|[Rr]efrigerate|[Ss]hape|[Bb]rush|[Gg]rill|[Ss]tart)(?= )';
export const VERB_START = new RegExp(`^(?:${ENGLISH}|(?:ו|(?:${THEN}|ו?את ה[א-ת'׳]+|${WHERE})\\s+)?(?:${VERBS}|${COLD}|${INTO})(?![א-ת]))`);

const JOIN = '\uE000';
/** מה שבסוגריים הוא הערה אחת: "2 כוסות סוכר (אני שמה כוס וחצי)" לא נחתך באמצע, גם כשיש בו פועל, כמות או פסיק */
export const keepNotes = (split: (text: string) => string[]) => (text: string): string[] =>
  split(text.replace(/\([^()]{2,120}\)/g, (note) => note.replaceAll(' ', JOIN))).map((part) => part.replaceAll(JOIN, ' '));

/** שואלים על אותה מילה ועל אותה שורה שוב ושוב, והפענוח של כמות יקר. כל אחת מפוענחת פעם אחת */
function remember<T>(read: (text: string) => T): (text: string) => T {
  const known = new Map<string, T>();
  return (text) => {
    if (!known.has(text)) {
      if (known.size > 5000) known.clear();
      known.set(text, read(text));
    }
    return known.get(text)!;
  };
}

/** הכמות שבשורה, או null. שורת מצרך היא קצרה. פסקה שלמה היא לא מצרך, ולפענח אותה כשורה אחת לוקח דקות */
const shortQuantity = remember((line) => parseIngredient(line).qty);
export const quantityIn = (line: string) => (line.length > 200 ? null : shortQuantity(line));

/* ---------- מילה אחת ---------- */

export const plain = (word: string) => word.replace(/[,.;:!?]+$/, '');
const VERB_WORD = new RegExp(`^(?:${VERBS})$`);
/** "השום לשמן, ואז עגבניות": כאן זה השמן ולא הפועל */
export const isVerb = remember((word) => VERB_WORD.test(plain(word)) && word !== 'לשמן,');
/** "מרטיבים ומגלגלים": יש כאן פועל של בישול, אולי עם ו' לפניו */
export const hasVerb = (text: string) => text.replace(/\([^()]*\)/g, '').split(' ').some((w) => isVerb(w) || isVerb(withoutAnd(w)));
/** קיצורים שכותבים ביד: "1 כפ' מלח", "2 כ' מים" */
const SHORT_UNIT = /^(?:כ|כפ|כפי|חב|יח|קופ|שק)['׳’]$/;
/** "מיכל" היא גם מידה וגם שם של אישה */
const measureOf = remember((word): 'measure' | 'piece' | undefined => {
  if (SHORT_UNIT.test(word)) return 'measure';
  const read = word.length > 12 ? null : readUnit(plain(word));
  const whole = read && read.form === plainMarks(plain(word)) && read.unit.kind !== 'count' && plain(word) !== 'מיכל';
  if (!whole) return undefined;
  return read.unit.kind === 'piece' && !['צרור', 'חופן'].includes(read.unit.one) ? 'piece' : 'measure';
});
/** כל המידות ש-units.ts מכיר, חוץ ממה שהוא עצמו המצרך ("בצל", "תפוחים") */
export const isUnit = (word: string) => measureOf(word) !== undefined;
/** יש בטקסט מידה של ממש. "ראש" ו"פרוסה" לא מספיקים: "עוגה לראש השנה" */
export const hasMeasure = (text: string) => text.split(/[\s,]+/).some((w) => measureOf(w) === 'measure');
/** "אחת" ב"ביצה אחת" שייכת למה שלפניה, ו-"3%" ב"חלב 3%" הוא לא כמות */
const isNumber = remember((word) => !/%|^(?:אח[דת]|מיכל)$/.test(plain(word)) && quantityIn(`${plain(word)} x`) !== null);
/** "וחצי", "ו-3" */
export const withoutAnd = (word: string) => word.replace(/^ו[-־]?(?=.)/, '');
export const isAmount = (word: string) => [word, withoutAnd(word)].some((w) => isNumber(w) || isUnit(w));
const SIZE = /^(?:גדוש|מלא|שטוח|גדול|קטן|נדיב|בינוני|מחוק)(?:ה|ת|ים|ות)?$/;
/** מילה שהיא עדיין הכמות ולא המצרך: גם "גדושה" ב"כף גדושה פפריקה" */
export const inAmount = (words: string[], i: number) => isAmount(words[i]) || (i > 0 && SIZE.test(words[i]) && isUnit(withoutAnd(words[i - 1])));

/** אחרי אלה הכמות היא המשך: "קופסה של 400 גרם", "2 או 3 ביצים" */
const CONNECTORS = new Set(['של', 'או', 'עד', 'בערך', 'עם', 'בלי', 'לפי', 'על', 'כולל', 'כ', 'כל']);
/** מצרכים שאומרים גם בלי כמות, ולכן הם סימן שהתחיל מצרך חדש */
export const ALONE = new Set(['ביצה', 'ביצים', 'בצל', 'גזר', 'שום', 'לימון', 'מלח', 'פלפל', 'פפריקה', 'כמון', 'כורכום', 'קינמון', 'פטרוזיליה', 'כוסברה', 'שמיר']);
/** "מיץ לימון", "שיני שום", "שמן שום" הם מצרך אחד */
export const joinsNext = (word: string) => (COMPOUND_HEADS.has(word) && !['סוכר', 'קמח', 'סילאן'].includes(word)) || ['שמן', 'שן', 'שיני', 'מרק', 'לחם', 'ראש', 'אטריות'].includes(word);
export const TIME = /^(?:דקות|דקה|דק'?|שעה|שעות|שעתיים|מעלות|mins?|minutes?|hours?)$/;

/** האם במקום הזה מתחיל מצרך עם כמות: "2 כוסות קמח". כמות בלי שם אחריה ("500 גרם") שייכת למה שלפניה */
function startsAmount(words: string[], i: number): boolean {
  if (!isAmount(words[i])) return false;
  const before = i > 0 ? plain(words[i - 1]) : '';
  if (before && before === words[i - 1] && (isNumber(before) || isUnit(before) || CONNECTORS.has(before))) return false;
  let next = i;
  while (next < words.length && (inAmount(words, next) || words[next] === 'של') && (next === i || plain(words[next - 1]) === words[next - 1])) next++;
  if (/\d[א-ת]/.test(words[i])) return true; // "3ביצים"
  const name = plain(words[next] ?? '');
  return !!name && plain(words[next - 1]) === words[next - 1] && !TIME.test(name) && !CONNECTORS.has(name);
}

/**
 * איפה בשורה של שם מתחיל בעצם מצרך: "שקשוקה 2 כוסות רסק", "שקשוקה - 3 ביצים", "2 כוסות אורז:". ‎-1 כשאין.
 * "פסטה 4 גבינות" ו"עוגת כוס יוגורט" הם שמות, ו"עוגה קמח 2 כוסות סוכר כוס" לא ברור.
 */
export function amountInName(text: string): number {
  if (hasVerb(text)) return -1;
  const words = text.split(' ');
  // "שעועית לבנה כוס, גריסים כוס, 6 ביצים" היא רשימה, ואין בה שם
  const first = words.findIndex(isAmount);
  return words.findIndex((word, i) => {
    if (i !== first || !startsAmount(words, i)) return false;
    if (i === 0) return isNumber(word) && !isUnit(word);
    if (/[-–+,:]$/.test(words[i - 1])) return true;
    return hasMeasure(words.slice(i, i + 3).join(' ')) && !(i === 1 && words[0].endsWith('ת'));
  });
}

/** "קופסת עגבניות 400 גרם מרוסקות": המשקל הוא של הקופסה, ולא מצרך חדש */
const PACK = /^(?:חבילה|חבילת|חבילות|קופסה|קופסת|קופסאות|שקית|שקיות|פחית)$/;
const isPackSize = (item: string[], words: string[], i: number) => item.some((w) => PACK.test(w)) && /^(?:גרם|גר'|מ"ל)$/.test(words[i + 1] ?? '');

/* ---------- כמה מצרכים ברצף ---------- */

const LOOSE = /^(?:הרבה|קצת|מעט|קורט|קמצוץ)$/;
/** "2 כוסות קמח 3 ביצים וכוס סוכר" הם שלושה מצרכים. "גרגרי חומוס 500 גרם" הוא אחד */
export function splitAmounts(text: string): string[] {
  const words = text.split(' ');
  const byAmount = startsAmount(words, 0);
  if (!byAmount && !(ALONE.has(words[0]) && !words.some(isAmount))) return [text];
  const items: string[][] = [[words[0]]];
  let depth = 0;
  for (let i = 1; i < words.length; i++) {
    const [word, before, item] = [words[i], words[i - 1], items.at(-1)!];
    depth += (before.match(/\(/g)?.length ?? 0) - (before.match(/\)/g)?.length ?? 0);
    // "1 כוס + 2 כפות סוכר": עד הסוכר עוד לא נאמר של מה
    const named = item.some((w, k) => w !== '+' && !inAmount(item, k) && !LOOSE.test(w));
    // "כף מיונז ובצל סגול" הם שניים. "מלח ופלפל" בלי שום כמות הם שורה אחת
    const bare = item.some(isAmount) ? withoutAnd(word) : word;
    const alone = ALONE.has(plain(bare)) && !joinsNext(before) && !CONNECTORS.has(before);
    // "3 ביצים והרבה פלפל שחור", "2 כפות חמאה קורט מלח"
    const loose = i + 1 < words.length && (word !== withoutAnd(word) || /^ק[ומ][רצ]/.test(word)) && LOOSE.test(withoutAnd(word));
    if (depth === 0 && named && (alone || loose || (startsAmount(words, i) && !isPackSize(item, words, i)))) items.push([alone || loose ? withoutAnd(word) : withAmountFirst(word)]);
    else item.push(word);
  }
  return items.map((item) => item.join(' ').replace(/\s*[,;+]$/, ''));
}
const withAmountFirst = (word: string) => (isNumber(word) || isUnit(word) ? word : withoutAnd(word));

/* ---------- כמה שלבים ברצף ---------- */

/** נקודה, סימן קריאה או סימן שאלה, ורווח. "1. מערבבים" ו"200 גר. קמח" נשארים שלמים */
export const splitSentences = (text: string): string[] => text.split(/(?<=[^\d][.!?]|\d{3}\.|\sל[-־]?\d{1,2}\.)(?<!(?:^|\s)(?:גר|דק|מל)\.)\s+/).filter(Boolean);
/** מי שמקלידה בטלפון שמה לפעמים אימוג'י במקום נקודה: "יצא אש 🔥 שמתי חבילת פסטה" */
export const AFTER_EMOJI = /(?<=\p{Extended_Pictographic}\uFE0F?)\s+(?=[^\s\p{Extended_Pictographic}])/u;

/** דברים שנזכרו בהם בסוף, גם כשאין לפניהם נקודה: "אה וגם 2 ביצים" */
const REMEMBERED = /^(?:אה+|אוי|אופס|שכחתי)[,.!]?$/;
const GLUE = '\u00a0';
const GLUED = new RegExp(`(^|\\s)(${THEN}|ו?לא)\\s+(?=(?:${VERBS})(?![א-ת]))`, 'g');
const COMMA_VERB = new RegExp(`(?<=[,;])\\s+(?=(?:(?:${THEN})\\s+)?(?:${VERBS}|${COLD})(?![א-ת]))`);

/** בלי סימני פיסוק, כל פועל מתחיל שלב. כשיש פסיקים חותכים רק בהם, ורק כשהמשפט ארוך */
function splitVerbs(sentence: string): string[] {
  if (/[,;]/.test(sentence)) return sentence.split(' ').length > 12 ? sentence.split(COMMA_VERB).map((s) => s.replace(/[,;]$/, '')) : [sentence];
  const words = sentence.replace(GLUED, (_, space, then) => space + then.replaceAll(' ', GLUE) + GLUE).split(' ');
  const verbOf = (word: string) => (/^ו?לא\u00a0/.test(word) ? '' : word.split(GLUE).at(-1)!);
  const first = words.findIndex((w) => isVerb(verbOf(w)));
  // פועל רק בהמשך המשפט: זה כנראה לא משפט של הוראות
  if (first < 0 || first > 3) return [sentence];
  // "ממשיכים לבשל": צורת המקור פותחת שלב רק אצל מי שכל ההוראות שלו כאלה
  const infinitive = verbOf(words[first]).startsWith('ל');
  const steps: string[][] = [];
  for (const [i, word] of words.entries()) {
    const verb = verbOf(word);
    const starts = i !== first && isVerb(verb) && (infinitive ? !isVerb(withoutAnd(words[i - 1] ?? '')) : !verb.startsWith('ל'));
    if (i === 0 || starts || REMEMBERED.test(word)) steps.push([word]);
    else steps.at(-1)!.push(word);
  }
  return steps.map((s) => s.join(' ').replaceAll(GLUE, ' '));
}

export const splitSteps = keepNotes((text) => splitSentences(text).flatMap(splitVerbs));

/* ---------- שם, מצרכים והכנה באותו משפט ---------- */

/** "קציצות לוקחים חצי קילו בשר": כמו הכותרת "מצרכים", רק באמצע המשפט */
const TAKES = 'צריך|צריכים|צריכה|לוקחים|לוקחת|לוקח|קחי|קח|קחו|תי?קחי?|לקחת|לקחתי|קונים';
const TAKE = new RegExp(`(?:^|\\s)(?:(?:את|אני|אנחנו)\\s+)?(?:${TAKES})[,:]?$`);
/** "לעוגת תפוזים צריך" ומיד הרשימה: השם הוא "לעוגת תפוזים" */
export const withoutTakeAtEnd = (text: string): string => text.replace(TAKE, '').trim();
/** "לוקחים 2 בצלים" ברשימה הוא "2 בצלים" */
export const withoutTake = (line: string): string => line.replace(new RegExp(`^(?:(?:את|אני|אנחנו)\\s+)?(?:${TAKES})\\s+`), '');
/** "קודם את מטגנת", "אחר כך אני שמה": המילים שלפני הפועל הן תחילת השלב, ולא סוף המצרך */
const LEAD = new RegExp(`(?:^|[\\s,])((?:${THEN}|ו?ככה|ו?עכשיו|ו?פשוט|ו?את ה[א-ת'׳]+)\\s+)+$`);
const PLACE = /^(?:ב(?:קערה|סיר|תבנית|מחבת|תנור|מיקסר|בלנדר)|ל(?:בלילה|בצק|מילוי|קרם|רוטב|ציפוי)(?![א-ת])|על|עם|אחרי|לפני|כש)/;

/** "עוגת תפוחים 3 תפוחים 2 כוסות קמח" הם שם ורשימה. null כשלא ברור איפה השם נגמר */
function nameAndList(text: string): string[] | null {
  const colon = text.match(/^([^:]{2,60}:)\s+(.+)$/) ?? dashOpening(text);
  // "אז ככה: לעוף עם אורז צריך 8 כרעיים": גם אחרי הנקודתיים עוד לא התחילה הרשימה
  const more = colon && nameAndTake(colon[2]);
  if (colon && more) return [colon[1], ...more];
  const words = (colon?.[2] ?? text).split(' ');
  const at = colon ? 0 : words.findIndex((_, i) => startsAmount(words, i));
  const list = words.slice(at);
  // "קמח 2 כוסות סוכר כוס": הכמות באה אחרי השם, וחיתוך היה מערבב ביניהם
  if (at < 0 || isAmount(list.at(-1)!)) return null;
  // הפסיק נשאר: "בננה קפואה, כף חמאת בוטנים" הוא רשימה בלי שם, ומי שמכיר מאכלים יחליט
  const name = colon?.[1] ?? withoutTakeAtEnd(words.slice(0, at).join(' '));
  return [name, list.join(' ')].filter(Boolean);
}

/** "לעוף עם אורז צריך 8 כרעיים, 2 כוסות אורז": המילה "צריך" מפרידה בין השם לרשימה */
function nameAndTake(text: string): string[] | null {
  const words = text.split(' ');
  const at = words.findIndex((_, i) => startsAmount(words, i));
  const head = words.slice(0, Math.max(at, 0)).join(' ');
  const name = withoutTakeAtEnd(head);
  return name && name !== head ? [name, words.slice(at).join(' ')] : null;
}
/** "אמרה שאת מכינה דגים אז הנה שלנו - 6 נתחי דג": מה שלפני הסימן הוא שיחה, גם אם יש בו "מכינה" */
function talkBeforeList(sentence: string): [string, string] | null {
  const m = sentence.match(/^([^:]{2,150}?(?::|\s[-–]))\s+(.+)$/);
  return m && hasVerb(m[1]) && startsAmount(m[2].split(' ', 12), 0) ? [m[1], m[2]] : null;
}
/** "המתכון של החמין- שעועית כוס, 6 ביצים": קו מפריד כמו נקודתיים. "עוף - קילו, אורז - 2 כוסות" הוא רשימה */
function dashOpening(text: string): RegExpMatchArray | null {
  const m = text.match(/^([^:\d]{2,60}?)\s*[-–]\s+(.+)$/);
  return m && !/\s[-–]|[-–]\s/.test(m[2]) && m[2].split(/[,+]\s/).length > 2 ? m : null;
}

/** שורה של שם ואחריו לפחות שני מצרכים. שורה רגילה נשארת כמו שהיא */
export function splitNamedList(line: string): string[] {
  // "מוסיפים 2 כוסות אורז ו-4 כוסות מים" הוא שלב, ו"מוסיפים" הוא לא שם
  if (VERB_START.test(line)) return [line];
  const parts = nameAndList(line);
  // "ברוטב רסק + 4 כוסות מים": סכום, ולא שם ואחריו רשימה
  return parts && parts.length > 1 && !parts[0].endsWith('+') && (parts.length > 2 || dashOpening(line) || splitAmounts(parts[1]).length > 1) ? parts : [line];
}

/** מתכון שלם בפסקה אחת. אחרי הפועל הראשון הכול הכנה, ומשם כבר לא מחפשים מצרכים */
export function splitParagraph(text: string): string[] {
  let cooking = false;
  const sentences = text.split(AFTER_EMOJI).flatMap(splitSentences).flatMap((s, i) => (i < 5 ? (talkBeforeList(s) ?? [s]) : [s]));
  return sentences.flatMap((sentence) => {
    // "איך עושים קוסקוס אמיתי?" ו"אמרה שאת מכינה דגים אז הנה שלנו -" הם לא תחילת ההכנה
    if (sentence.endsWith('?') || (/[:–-]$/.test(sentence) && !VERB_START.test(sentence))) return [sentence];
    const words = sentence.split(' ');
    // "5 ביצים להפריד, 250 גרם גבינה": הפועל מתאר את הביצים, והרשימה נמשכת
    const describes = (i: number) => i > 1 && /[^,.]$/.test(words[i - 1]) && words[i].endsWith(',') && startsAmount(words, i + 1);
    let verb = words.findIndex((w, i) => (isVerb(w) || isVerb(withoutAnd(w))) && !describes(i));
    // "הכי פשוט בעולם, לוקחים כרובית שלמה, מבשלים אותה": כבר כאן התחילה ההכנה
    const take = words.findIndex((w, i) => i > 0 && i < verb && /[,.:]$/.test(words[i - 1]) && TAKE.test(w));
    const taking = take > 0 && !words.slice(0, verb).some(isAmount);
    if (taking) verb = take;
    const lead = verb > 0 && `${words.slice(Math.max(0, verb - 5), verb).join(' ')} `.match(LEAD)?.[0].trim().replace(/^,\s*/, '');
    if (lead) verb -= lead.split(' ').length;
    if (cooking || verb === 0) {
      cooking = true;
      return splitVerbs(sentence);
    }
    const head = (verb < 0 ? words : words.slice(0, verb)).join(' ').replace(/[,;]$/, '');
    // "ריבת תותים: על כל קילו שמים...": אחרי הנקודתיים מגיע שלב, ולא רשימה
    const opening = verb > 0 && head.match(/^([^:]{2,60}:)\s+(.+)$/);
    if (opening && PLACE.test(opening[2])) {
      cooking = true;
      return [opening[1], ...splitVerbs(sentence.slice(opening[1].length).trim())];
    }
    const parts = nameAndList(head);
    if (verb < 0) return parts ?? [sentence];
    cooking = true;
    const joined = !lead && !taking && !isVerb(words[verb]);
    if (joined && !parts) return [sentence];
    if (parts && joined) {
      // "לוקחים 3 תפוחי אדמה ומגררים": בלי המצרך נשאר "ומגררים", ולכן המשפט נשאר שלם
      const at = words.findIndex((_, i) => startsAmount(words, i));
      const from = at > 0 && TAKE.test(words[at - 1]) ? at - 1 : at;
      if (splitAmounts(parts.at(-1)!).length === 1) return [words.slice(0, from).join(' '), ...splitVerbs(words.slice(from).join(' '))].filter(Boolean);
      words[verb] = withoutAnd(words[verb]);
    }
    // סיפור ארוך ואחריו הוראות: "זה הקוסקוס שסיפרתי לך עליו שמים 2 כוסות"
    const story = verb > 6 && words.some((_, i) => i > verb && startsAmount(words, i));
    // "בקערה גדולה מערבבים" הוא שלב אחד. "מרק עדשים מטגנים בצל" הוא שם ואחריו שלב
    if (!parts && (PLACE.test(head) || words.slice(0, verb).some(isAmount) || (verb > 6 && !story))) return [sentence];
    const [first, second, ...others] = splitVerbs(words.slice(verb).join(' '));
    return [...(parts ?? [head]), ...(taking && second ? [`${first}, ${second}`, ...others] : [first, second ?? '', ...others].filter(Boolean))];
  });
}

/**
 * קריאת טקסט חופשי של מתכון (בדרך כלל הודעת WhatsApp) וחלוקה שלו לשם, מצרכים, שלבים והערות.
 * העיקרון: שורה שלא ברור לאן היא שייכת נכנסת למקום הסביר, ואף פעם לא נזרקת.
 */
import { dishNameIn, isChatter, isIngredientOnly, isPlainName, isTalk, nicknameIn, withoutFor, withoutHello } from './dishName';
import { STARTS_WITH_LAMED } from './ingredientName';
import { AFTER_EMOJI, keepNotes, hasMeasure, hasVerb, inAmount, isAmount, isVerb, amountInName, quantityIn, splitAmounts, splitNamedList, splitParagraph, splitSteps, VERB_START, VERBS, withoutTake, withoutTakeAtEnd } from './paragraph';
import { isHeaderLine } from './scale';
import { isPantryBasic } from './pantry';
import { aisleOf } from './shopping';

export interface ParsedRecipeText {
  title: string;
  ingredients: string[];
  steps: string[];
  notes: string;
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  /** הייתה כותרת "מצרכים", ולכן הרשימה היא מה שהכותבת התכוונה אליו ולא ניחוש */
  listed: boolean;
  /** מה שנאמר בשיחה ונכנס להערות. אם יש בו כמות, אולי פספסנו מצרך */
  said: string[];
}

type Section = 'none' | 'ingredients' | 'steps' | 'notes';

/* ---------- ניקוי ---------- */

const EMOJI = '\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\uFE0F\\u200d\\u20E3';
const LEADING_MARKS = new RegExp(`^[\\s${EMOJI}•·▪◦●○■□✓✔☐☑*\\->–—_~]+`, 'u');
const ANY_EMOJI = /\s*(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200d)+\s*/gu;
const TRAILING_EMOJI = new RegExp(`[\\s${EMOJI}]+$`, 'u');

/** מסיר תבליטים, מספור, אימוג'י וכוכביות של WhatsApp מתחילת שורה ומסופה */
export function cleanLine(line: string): string {
  return line
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/^\s*(\d)\uFE0F?\u20E3/, '$1. ') // 1️⃣ הוא מספור לכל דבר
    .replace(LEADING_MARKS, '')
    .replace(/^\(?\d{1,2}\s*[.)](?!\d)\s*/, '')
    .replace(/^שלב\s*\d+\s*[:.)\-–]?\s*/, '')
    .replace(/[*_~]+/g, '')
    .replace(TRAILING_EMOJI, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** מה ש-WhatsApp מוסיף כשמעתיקים כמה הודעות: "[12:30, 1/1/2026] אמא: " או "1.1.2026, 12:30 - אמא: " */
const CHAT_PREFIX = /^[\u200e\u200f\s]*(?:\[[^\]]*\d{1,2}:\d{2}[^\]]*\]|\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s+-)\s*[^:]{1,40}:\s+/;
/** "דנה: היי פרח": השם של מי שכתבה, כמו שמעתיקים אותו מהטלפון */
const SPEAKER = /^[א-ת'׳]{2,12}(?: [א-ת'׳]{2,12})?:\s+(?=(?:הי+|היוש|הלו+|שלום|אהלן|בוקר טוב|ערב טוב)(?![א-ת]))/;
/** שורות שהן לא חלק מהמתכון */
const NOISE = /^(?:הועבר(?:ה)?(?: פעמים רבות)?|forwarded(?: many times)?|<?ההודעה נערכה>?|<?המדיה (?:לא נכללה|הושמטה)>?|<media omitted>|נשלח באהבה מ.*|המתכון המקורי\s*(?::.*)?|(?:ו?(?:שיהיה )?(?:בהצלחה(?: רבה)?|בתי?אבון)[\s!.,]*)+(?:(?:אמא|אימא|יקרה|לך|לכם|לכולם)[\s!.,]*)*|https?:\/\/\S+)$/i;

const PEOPLE = 'מנות|סועדים|איש|אנשים|נפשות';
const AMOUNT = '(\\d+)(?:\\s*[-–]\\s*\\d+)?';

/** שם נקי: בלי "מתכון ל...", בלי גרשיים מסביב ובלי סימן בסוף */
export function tidyTitle(raw: string): string {
  let t = withoutTakeAtEnd(cleanLine(raw).replace(ANY_EMOJI, ' '))
    // "פשטידת ברוקולי נו מה הבעיה"
    .replace(/\s+נו\s.*$/, '')
    .replace(/^(?:שם המתכון|שם)\s*[:\-–]\s*/, '')
    .replace(/^(?:(?:אז|ככה|טוב|נו)\s+)+/, '')
    .replace(/^(?:בשביל|כדי להכין|את(?=\s+ה))\s+/, '')
    // "בקשר לפוקצ'ה", "לגבי הבורקס"
    .replace(/^(?:(?:בקשר|בנוגע) ל|(?:לגבי|בעניין) ה?)-?(?=[א-ת]{3})/, '')
    // "סלט קינואה (4 מנות)", "חמין ל-6 אנשים": המנות כבר נקראו
    .replace(new RegExp(`[\\s,(]+(?:ל|כ|לכ)?[-־\\s]*${AMOUNT}\\s*(?:${PEOPLE})\\)?(?=\\s*:?$)`), '')
    // "עדשים עם בצל, ככה:"
    .replace(/[,\s]+(?:אז )?(?:ככה|כך)\s*:?$/, '');
  const m = t.match(/^ה?מתכון(?:\s+\d{1,2}(?=\s*[:\-–]))?(?:\s*[:\-–]\s*|\s+)(?=\S)/);
  if (m) {
    const rest = t.slice(m[0].length).replace(/^של(?=\s+ל)\s+/, '');
    t = rest.startsWith('ל') && !STARTS_WITH_LAMED.test(rest) ? rest.slice(1) : rest;
  }
  return t
    .replace(/[:!.,\s\-–]+$/, '')
    .replace(/^["״“”'](.+)["״“”']$/, '$1')
    .trim();
}

/** "לבצק:" או "180." כשלב בפני עצמו היו מסך ריק במצב בישול. מצרפים אותם לשלב שאחריהם */
export function mergeStepHeaders(steps: string[]): string[] {
  const out: string[] = [];
  let header = '';
  for (const s of steps) {
    if (isHeaderLine(s) || /^\d+\.?$/.test(s)) {
      header = header ? `${header} ${s}` : s;
      continue;
    }
    out.push(header ? `${header} ${s}` : s);
    header = '';
  }
  return header ? [...out, header] : out;
}

/* ---------- זיהוי ---------- */

const INGREDIENT_HEADINGS = /^(?:ה?מצרכים|ה?מרכיבים|ה?רכיבים|ה?חומרים|רשימת ה?(?:מצרכים|מרכיבים|קניות)|מה (?:ש)?צריך|מה צריכים|צריך|קניות)(?:\s+(?:שצריך|למתכון))?/;
/** "מצרכים לבצק:", "מצרכים לעוגת תפוחים: 5 תפוחים" */
const INGREDIENTS_FOR = new RegExp(`${INGREDIENT_HEADINGS.source}\\s+(?!למתכון)(ל[א-ת]{2,}[א-ת ]{0,40}?)\\s*(?:$|[-–:]\\s*(.*)$)`);
const STEP_HEADINGS =
  /^(?:(?:אופן ה?)?ביצוע|אופן ה?הכנה|אופן ה?עשייה|הוראות ה?הכנה|הוראות|[הל]?הכנה|שלבי ה?הכנה|שלבים|איך (?:מכינים|עושים|להכין)(?: את זה)?|ככה מכינים|דרך ה?הכנה|תהליך ה?הכנה|מהלך ה?הכנה|סדר ה?פעולות)/;
const NOTE_HEADINGS = /^(?:הערות|הערה|טיפים|טיפ|סודות|ה?סוד|חשוב|שימי לב|שימו לב|לשים לב)(?: של אמא| ממני| שלי)?/;
/** איך קוראים לחלקים של מתכון. גם server/recipeFromText.ts נשען על זה */
export const PART_WORDS = 'בצק|מילוי|קרם|רוטב|ציפוי|קישוט|תיבול|מרינדה|בסיס|תחתית|זיגוג|סירופ|קצפת|פירורים|מעטפת|בלילה';
/** "ציפוי שוקולד" אחרי ההכנה הוא עוד חלק של אותו מתכון, ולא מתכון נוסף */
const PART_NAME = new RegExp(`^ה?(?:${PART_WORDS}|שכבה|תוספת)(?![א-ת])`);
/** אחרי ל' גם מאכל או פעולה הם חלק: "לסלט", "לטיגון". לבד בשורה הם שם של מתכון או שלב */
const PARTS = `${PART_WORDS}|מלית|הגשה|עוגה|קציצות|סלט|מרק|בשר|עוף|אורז|טיגון|הברשה|ציפוי העליון`;
const PART = new RegExp(`^ל(?:${PARTS}|שכבה.*)$`);
/** "לסלט חסה אחת, מלפפון": שם החלק והמצרך הראשון שלו באותה נשימה */
const PART_FOR = new RegExp(`^ל(?:${PARTS})(?=\\s)`);
const DISH_PART = /^(?:עוגה|קציצות|סלט|מרק|בשר|עוף|אורז)$/;
/** "בצק - 500 גרם סולת", "למילוי: 2 בצלים" באמצע הודעה */
const PART_INSIDE = new RegExp(`(?:^|(?<=[.;,:!])\\s+|\\s+(?=ל))(?:ה|ל)?(${PARTS})\\s*[-–:]\\s+`, 'g');

/** כותרת של חלק, בצורה אחת: "לבצק-", "*למלית*" ו"לבצק :" הן "לבצק:". null כשזו לא כותרת */
function partHeader(text: string, next = ''): string | null {
  const bare = text.replace(/\s*[-–:]+$/, '');
  // "לקראמבל" ומיד אחריו מצרך: גם חלק שלא מוכר לנו. "לימון" ו"לחם" הם מצרכים
  const some = /^ל[א-ת]{3,}(?: [א-ת]+)?$/.test(bare) && !STARTS_WITH_LAMED.test(bare) && !VERB_START.test(bare) && looksLikeIngredient(next);
  // "הבצק" לבד בשורה, ומתחתיו 2 כוסות קמח
  const alone = PART_NAME.test(bare) && wordCount(bare) === 1 && looksLikeIngredient(next);
  return PART.test(bare) || some || alone ? `${bare}:` : null;
}

/** "בצק - 500 גרם סולת + מים. מילוי - 400 גרם בשר": כל חלק מקבל כותרת. חלק אחד עם מצרך אחד הוא "קצפת - 2 חבילות" */
function splitParts(text: string): string[] {
  // "בצק 3 כוסות קמח 2 ביצים": בלי קו ובלי נקודתיים
  const bare = text.match(PART_NAME)?.[0] ?? '';
  const list = text.slice(bare.length).trim();
  if (bare && isAmount(list.split(' ', 1)[0]) && splitInlineList(list).length > 1) return [`ל${bare.replace(/^ה/, '')}:`, list];
  const forPart = text.match(PART_FOR)?.[0];
  if (forPart && !hasVerb(text)) {
    const items = splitInlineList(text.slice(forPart.length).trim());
    if (items.length > 1 && looksLikeIngredient(items[0]) && !/^(?:צריך|לוקחים)/.test(items[0])) return [`${forPart}:`, items.join(', ')];
  }
  // "המתכון לקציצות: 2 ביצים" אומר את השם
  const heads = [...text.matchAll(PART_INSIDE)].filter((m) => isAmount(text.slice(m.index + m[0].length).split(' ', 1)[0]) && !/מתכון$/.test(text.slice(0, m.index)));
  if (heads.length === 0) return [text];
  const bodies = heads.map((m, i) => text.slice(m.index + m[0].length, heads[i + 1]?.index).trim().replace(heads[i + 1] ? /\.$/ : /$^/, ''));
  // "וגם העוף: 1 עוף שלם, 2 לימונים" הוא מתכון ולא חלק
  if (heads.length === 1 && (splitInlineList(bodies[0]).length < 2 || (DISH_PART.test(heads[0][1]) && !/^\s*ל/.test(heads[0][0])))) return [text];
  return [text.slice(0, heads[0].index).trim(), ...heads.flatMap((m, i) => [`ל${m[1]}:`, bodies[i]])].filter(Boolean);
}

/** מחזיר null כשזו לא כותרת, '' ככותרת לבד, או את מה שכתוב אחרי הנקודתיים */
function headingRest(line: string, re: RegExp): string | null {
  const m = line.match(re);
  if (!m) return null;
  // "רכיבים (4 סועדים):"
  const rest = line.slice(m[0].length).trim().replace(/^\([^()]*\)\s*(?=:|$)/, '');
  if (/^[:：?!\-–.\s]*$/.test(rest)) return '';
  const inline = rest.match(/^\??\s*[:：]\s*(.+)$/) ?? rest.match(/^\s*[-–]\s+(.+)$/);
  return inline ? inline[1].trim() : null;
}

/** "מלח גס חצי שעה", "מנוחה 5 דקות": הכמות היא זמן, ולכן זה שלב */
const takesTime = (line: string) => HAS_DURATION.test(line) && !hasMeasure(line);

/** "תרנגולת אחת גדולה". "פעם אחת", "כל אחד" ו"בסיר אחד" הם לא מצרך */
const ONE = /^(?!ב|כל |עוד |פעם |רגע |דקה |שעה |אף |רק )[א-ת]{2,} אח[דת](?![א-ת])/;

/** "1 כוס מיץ תפוזים (סחוט זה הכי טוב, אבל גם מקרטון הולך)": ההערה לא הופכת את המצרך לשלב */
const withoutNote = (line: string) => line.replace(/\s*\([^()]*\)/g, '').trim() || line;

function looksLikeIngredient(whole: string): boolean {
  const line = withoutNote(whole);
  if (VERB_START.test(line) || /[?:]$/.test(line)) return false;
  const words = line.split(' ').length;
  if (takesTime(line)) return false;
  if (words <= 8 && (quantityIn(line) !== null || (words <= 4 && ONE.test(line)))) return true;
  if (/לפי הטעם|קורט|קמצוץ|מעט|לקישוט|לטיגון|להברשה/.test(line) && words <= 7) return true;
  return hasMeasure(line) && words <= 8;
}

/** שורה ארוכה היא בדרך כלל שלב, חוץ ממצרך מפורט שנפתח בכמות */
const looksLikeStep = (line: string) => VERB_START.test(line) || (withoutNote(line).split(' ').length > 9 && quantityIn(line) === null);

/** "עוף, תפוחי אדמה, בצל, פפריקה, שמן": מאכלים בין פסיקים הם רשימה, גם בלי אף כמות. "פסטה, שמנת ופטריות" הוא אולי שם, ו"שמן, מלח, פפריקה" נשאר שורה אחת */
function isFoodList(text: string): boolean {
  const parts = text.replace(/[.,]$/, '').split(/\s*[,،]\s+/);
  if (parts.length < 3 || hasVerb(text) || !isIngredientOnly(text) || !parts.every((p) => p && wordCount(p) <= 3)) return false;
  return parts.filter((p) => !isPantryBasic(p)).length > 1 && parts.filter((p) => aisleOf(p) !== 'other').length * 4 >= parts.length * 3;
}

/** "3 ביצים, כוס סוכר, 2 כוסות קמח" בשורה אחת, גם בלי פסיקים. "2 כוסות קמח, מנופה" נשאר כמו שהוא */
const splitInlineList = keepNotes((line) => {
  // "500 גרם סולת + 300 מ"ל מים + מלח" הם שלושה. "ביצה + חלמון" הם שורה אחת, וגם "1 כוס + 2 כפות סוכר"
  const sums = line.split(/\s+\+\s+/);
  const named = sums.every((p) => !p.split(' ').every((_, i, all) => inAmount(all, i)));
  const plus = named && (sums.length > 2 || (sums.length === 2 && sums.every(hasMeasure)));
  const parts = line.split(plus ? /\s*[,،;/]\s+|\s+\+\s+/ : /\s*[,،;/]\s+/).filter(Boolean);
  const real = parts.filter((p) => looksLikeIngredient(p) || splitAmounts(p).length > 1).length;
  // "קילו סולת, מים, שמן": מילים קצרות בין פסיקים הן רשימה גם כשרק לאחת יש כמות
  const short = parts.length > 2 && parts.every((p) => wordCount(p) <= 3 && !VERB_START.test(p));
  const items = ((real >= 2 && real * 2 >= parts.length) || (real > 0 && short) || isFoodList(line) ? parts : [line]).flatMap(splitAmounts);
  return items.length > 1 ? items.map((p) => p.replace(/\.$/, '')) : items;
});

/** "קמח - 2 כוסות" הופך ל"2 כוסות קמח", כדי שאפשר יהיה לחשב מחדש לפי מנות */
function amountFirst(line: string): string {
  const m = line.match(/^([א-ת][^\d,:]*?)\s*[-–:]\s*(.+)$/);
  // "מיץ מ-2 לימונים": הקו שייך לאות שלפניו
  if (!m || m[2].split(' ').length > 3 || /(?:^|\s)[בהוכלמ]$/.test(m[1])) return line;
  return quantityIn(m[2]) !== null || hasMeasure(m[2]) ? `${m[2]} ${m[1]}` : line;
}

/* ---------- מנות וזמנים ---------- */

const PIECES = 'יחידות|פרוסות|עוגיות|לחמניות|קציצות|כדורים|לביבות|סופגניות|מאפים|חתיכות';
const COMES_OUT = '(?:זה )?(?:יוצא(?:ים|ות)?|מתקבל(?:ים|ות)?)(?: בערך)?';

function servingsIn(text: string): number | undefined {
  const m =
    text.match(new RegExp(`${AMOUNT}\\s*(?:${PEOPLE})(?![א-ת])`)) ??
    text.match(/(?:מנות|כמות)\s*[:\-–]\s*(\d+)/) ??
    // "2 פרוסות לחם" הוא מצרך. רק "ל-30 עוגיות" או "יוצא 30 עוגיות" הם כמות
    text.match(new RegExp(`(?:^|[\\s(])(?:ל|כ|לכ|${COMES_OUT})[-־\\s]*(?:כ-?\\s*)?${AMOUNT}\\s*(?:${PIECES})(?![א-ת])`, 'm')) ??
    // "יוצא 12", לבד בשורה
    text.match(new RegExp(`^${COMES_OUT}\\s+(?:כ-?\\s*)?${AMOUNT}[.!]?$`, 'm'));
  const n = m ? Number(m[1]) : 0;
  return n > 0 && n < 200 ? n : undefined;
}

const HOURS = 'שעתיים וחצי|שעתיים|שעה וחצי|שעה ורבע|שלושת רבעי שעה|חצי שעה|רבע שעה|שעה|\\d+\\s*(?:שעות|ש[\'׳])';
const MINUTES = '\\d+(?:\\s*[-–]\\s*\\d+)?\\s*(?:דקות|דק[\'׳]?)';
const DURATION = `(?:(?:${HOURS})(?:\\s*ו[-־\\s]*(?:${MINUTES}))?|${MINUTES})`;
const HAS_DURATION = new RegExp(`(?:^|\\s)${DURATION}(?![א-ת])`);
const WORD_MINUTES: [string, number][] = [
  ['שלושת רבעי שעה', 45],
  ['חצי שעה', 30],
  ['רבע שעה', 15],
  ['שעתיים וחצי', 150],
  ['שעתיים', 120],
  ['שעה וחצי', 90],
  ['שעה ורבע', 75],
  ['שעה', 60],
];

/** "שעה ו-20 דקות" = 80. בטווח ("30-40 דקות") לוקחים את ההתחלה */
function toMinutes(duration: string): number {
  const hours = duration.match(/(\d+)\s*ש/);
  const minutes = duration.match(/(\d+)(?:\s*[-–]\s*\d+)?\s*דק/);
  const words = hours ? 0 : (WORD_MINUTES.find(([w]) => duration.startsWith(w))?.[1] ?? 0);
  return Number(hours?.[1] ?? 0) * 60 + words + Number(minutes?.[1] ?? 0);
}

function minutesAfter(text: string, label: string): number | undefined {
  const m = text.match(new RegExp(`(?:^|\\s|·)${label}\\s*[:\\-–]?\\s*(?:כ-?)?(${DURATION})`, 'm'));
  return m ? toMinutes(m[1]) : undefined;
}

/** שורה שכולה פרטים ("6 מנות · 35 דק'", "הכנה: 20 דקות"). המידע ממנה כבר נאסף, והיא לא מצרך */
const INFO_PART = new RegExp(
  `^(?:ה?המתנה\\s*:.+|(?:(?:מתאים|מספיק|${COMES_OUT})\\s+)?(?:ל|כ|לכ)?[-־\\s]*(?:כ-?)?${AMOUNT}\\s*(?:${PEOPLE})|` +
    `(?:ל|כ|לכ|${COMES_OUT})[-־\\s]*(?:כ-?\\s*)?${AMOUNT}\\s*(?:${PIECES})[.!]?|${COMES_OUT}\\s+(?:כ-?\\s*)?${AMOUNT}[.!]?|(?:מספר\\s+)?(?:מנות|כמות)\\s*[:\\-–]\\s*\\d+.*|` +
    `(?:זמן\\s*)?(?:ה?כנה|ה?כולל|ה?בישול|ה?אפייה|ה?הכנה|ה?עבודה)?\\s*[:\\-–]?\\s*(?:כ-?)?${DURATION})$`,
);
const isInfoLine = (line: string) =>
  line
    .split(/\s*[·|•]\s*/)
    .map(cleanLine)
    .filter(Boolean)
    .every((p) => INFO_PART.test(p));

/** זמן בלי מילה לידו ("6 מנות · 35 דק'"), כמו בהודעות שהאפליקציה שולחת */
function bareDuration(lines: Line[]): number | undefined {
  for (const { text, numbered } of lines) {
    if (numbered || headingRest(text, STEP_HEADINGS) !== null) break;
    const part = isInfoLine(text) && text.split(/\s*[·|•]\s*/).map(cleanLine).find((p) => new RegExp(`^${DURATION}$`).test(p));
    if (part) return toMinutes(part);
  }
  return undefined;
}

/* ---------- החלוקה עצמה ---------- */

/** מילים אישיות שסוגרות הודעה. הן לא שלב, אבל גם לא לזריקה: הן נכנסות להערות */
const FAREWELL = /^(?:ו?בהצלחה|ו?בתי?אבון|תי?הנ[יו]|נשיקות|חיבוק|אוהבת?|מתגעגעת?|מקווה|תגידי|ת?ספרי|מחכה|תודה|טעים|יאמי|שבת שלום|חג שמח|לילה טוב|אם יש שאלות|תתקשרי|תצלמי|יאללה|ביי|להתראות|נתראה|מתי|בכבוד רב|בברכה|בידידות|כל טוב|שלך|ת?להרגיש טוב|תרגישי טוב|רפואה שלמה|ו?זהו|באהבה|המון (?:אהבה|נשיקות))(?![א-ת])/;
/** "אופים 40 דקות. נשיקות, מאיה": החתימה נחתכת מהשלב שלפניה */
const SIGN_OFF = /\s+(?=ו?(?:בהצלחה|בתי?אבון|נשיקות|חיבוק|חיבוקים|תי?הנ[יו]|באהבה|שבת שלום|חג שמח|אוהבת אותך|ביי|בכבוד רב|בברכה|כל טוב)(?:$|[\s,.!]).{0,40}$)/;
/** "אה וגם 2 ביצים", "שכחתי, צריך גם חצי כוס שמן": מצרך שנזכרו בו מאוחר */
const REMEMBERED = /^(?:(?:אה+|אוי|אופס|רגע|סליחה|שכחתי|לכתוב|להגיד|ש?צריך|ו?גם|ו?עוד|ו?בנוסף)(?:[\s,.:!]+|$))+/;


/**
 * "היי אמא, הנה המתכון: 2 כוסות קמח, 3 ביצים" היא ברכה שיש בה מתכון.
 * מחזיר את הברכה לבד ואת המתכון לבד, כדי ששום מצרך לא ילך לאיבוד.
 */
function splitGreeting(text: string): { hello: string; rest: string } {
  const parts = text.split(/([,:!]\s+)/);
  // "הנה המתכון לעוגה ל-12 מנות" היא עדיין ברכה
  const from = parts.findIndex((part) => {
    // "ראש חודש שמח" הוא לא ראש של כלום
    const p = withoutHello(part);
    return hasMeasure(p) || (VERB_START.test(p) && !isChatter(p)) || (isAmount(p.split(' ', 1)[0]) && looksLikeIngredient(p)) || (/[\d¼½¾⅓⅔]/.test(p) && !p.includes('מתכון'));
  });
  return from < 0 ? { hello: text, rest: '' } : { hello: parts.slice(0, from).join(''), rest: parts.slice(from).join('') };
}

interface Line {
  text: string;
  /** השורה הייתה ממוספרת במקור: רמז חזק לשלב */
  numbered: boolean;
  /** האימוג'י שבסוף השורה. יורד ממצרכים ומשלבים, ונשאר בהערות: אלה המילים האישיות */
  tail: string;
}

/** כותרת באמצע שורה: "לביבות מצרכים: 3 קישואים הכנה: מגררים" */
const HEADING_INSIDE = /\s+(?=(?:ה?מצרכים|ה?מרכיבים|ה?חומרים|אופן ה?הכנה|הוראות ה?הכנה|הוראות|ה?הכנה|טיפ)\s*:)/;
/** בהכתבה קולית אין נקודתיים: "מצרכים 2 כוסות אורז הכנה לשים הכול בסיר" */
const SPOKEN_HEADINGS = new RegExp(`(^|\\s)(ה?(?:מצרכים|מרכיבים|חומרים)(?=\\s+(?:\\d|חצי|רבע|שתי|שלוש|כוס|כף|חבילת))|(?:אופן )?ה?הכנה(?=\\s+(?:${VERBS})(?![א-ת])))`, 'g');
const HEADING_OPENS = /(?:זמן|רשימת|אופן|הוראות|שלבי|דרך|תהליך|מהלך)$/;
function splitHeadings(text: string): string[] {
  const parts: string[] = [];
  // "זמן הכנה: 20 דקות" לא נחתך לפני "הכנה:"
  for (const part of text.replace(SPOKEN_HEADINGS, '$1$2:').split(HEADING_INSIDE)) {
    if (HEADING_OPENS.test(parts.at(-1) ?? '')) parts.push(`${parts.pop()} ${part}`);
    else parts.push(part);
  }
  return parts;
}

/** "🥚 2 ביצים 🧈 100 גרם חמאה", "הילדים אוהבים את זה 😘 כוס שמן": האימוג'י מפריד בין מצרכים כמו ירידת שורה */
function splitEmoji(text: string): string[] {
  const parts = text.split(AFTER_EMOJI);
  return parts.slice(1).some((p) => isAmount(p.split(' ', 1)[0])) ? parts.map(cleanLine) : [text];
}

const isHeading = (text: string) => [INGREDIENT_HEADINGS, STEP_HEADINGS, NOTE_HEADINGS].some((re) => headingRest(text, re) !== null);
const wordCount = (text: string) => text.split(' ').length;

/** "חצי כרוב, 3 כפות מיונז. חותכים דק ומערבבים": רשימה והכנה באותה שורה */
function listThenSteps(text: string): boolean {
  const words = text.split(' ');
  const verb = words.findIndex(isVerb);
  return verb > 2 && words.slice(0, verb).filter(isAmount).length > 1;
}

const ONLY_YES = /^(?:(?:כן|לא|בטח|ברור|סבבה|אוקיי?|אוקי|רגע|שנייה|בכיף)[\s!.,?]*)+$/;
const THANKS = /^[א-ת'׳ ]{2,21}:\s+(?:תודה|יופי|מעולה|מושלם)(?: רבה)?[\s!.,]*$/;
/**
 * שיחה שהועתקה: "אמא של עדי: כן", "אמא של עדי: 2 סלים פטריות". מה שחוזר לפני הנקודתיים הוא מי שמדברת.
 * "סוכר: חצי כוס" חוזר גם הוא, פעם בבצק ופעם במילוי, וזה מצרך: אותו אסור להוריד.
 */
function withoutSpeakers(rows: string[]): string[] {
  const before = (row: string) => row.match(/^([א-ת][א-ת'׳ ]{1,20}):\s+(?=\S)/)?.[1] ?? '';
  const names = rows.map(before);
  const said = (i: number) => rows[i].slice(names[i].length + 1).trim();
  const isAmountOf = (name: string) => names.some((n, i) => n === name && said(i).split(' ').every((_, j, all) => inAmount(all, j)));
  const isFood = (name: string) => aisleOf(name) !== 'other' || isPantryBasic(name) || isAmountOf(name);
  const speaks = (name: string) =>
    name !== '' && names.indexOf(name) !== names.lastIndexOf(name) && !isHeading(`${name}:`) && !PART_NAME.test(name.replace(/^ל/, '')) && !isFood(name);
  if (!names.some(speaks)) return rows;
  const words = (i: number) => {
    // "את צריכה 3 חצילים" הוא מצרך, ולא השם של המתכון
    const needed = withoutTake(said(i));
    return isAmount(needed.split(' ')[0]) ? needed : said(i);
  };
  return rows.map((row, i) => (speaks(names[i]) ? words(i) : row)).filter((row) => !ONLY_YES.test(row) && !THANKS.test(row));
}

/** "פשטידת קישואים (4 קישואים, 3 ביצים, גביע שמנת)": כל הרשימה בסוגריים אחרי השם */
function splitBrackets(line: string): string[] {
  const m = line.trim().match(/^([^()\d]{3,40}?)\s*\(([^()]+)\)$/);
  const items = m?.[2].split(/,\s+/) ?? [];
  // "מוסיפים את התבלינים (כפית כמון, כפית כורכום)" הוא שלב אחד
  return m && !hasVerb(m[1]) && items.length > 2 && items.filter(looksLikeIngredient).length > 1 ? [m[1], m[2]] : [line];
}

/** "הכי טעים בעולם, לוקחים קילו כנפיים": מחמאה היא לא שם ולא מצרך */
const PRAISE = '(?:זה |יצא |יוצא )?(?:הכי |ממש |פשוט |כל כך )?(?:טעים|טעימה|טעימים|מושלם|מושלמת|מדהים|מדהימה|פצצה)(?: (?:בעולם|שיש|ביותר|ממש|מאוד|בטירוף))*';
const PRAISE_FIRST = new RegExp(`^(${PRAISE})\\s*[!.,]+\\s*(?=[א-ת\\d])`);
const ONLY_PRAISE = new RegExp(`^${PRAISE}[\\s!.,]*$`);

function toLines(raw: string): Line[] {
  const lines = withoutSpeakers(raw.split(/\r?\n/).map((l) => l.replace(CHAT_PREFIX, '').replace(SPEAKER, ''))).flatMap((l) => l.replace(PRAISE_FIRST, '$1\n').split('\n')).flatMap(splitBrackets)
    .map((l) => ({ text: cleanLine(l), tail: l.match(TRAILING_EMOJI)?.[0].trimEnd() ?? '', numbered: /^[\s*_\u200e\u200f]*(?:\d{1,2}\s*[.)](?!\d)|\d\uFE0F?\u20E3|שלב\s*\d)/.test(l) }))
    .filter((l) => l.text && !NOISE.test(l.text));

  const total = lines.reduce((n, l) => n + wordCount(l.text), 0);
  let headed = false;
  return lines.flatMap((line, i) => {
    const pieces = keepNotes((whole) =>
      // "ריזוטו פטריות | 4 מנות | 40 דק"
      whole.split(/\s+\|\s+/).flatMap(splitEmoji).flatMap(splitHeadings).flatMap(splitParts).flatMap((text) => {
        headed ||= isHeading(text);
        if (headed || line.numbered || wordCount(text) < 6 || isInfoLine(text)) return [text];
        // כשרוב ההודעה היא פסקה אחת, המתכון כולו שם
        return wordCount(text) * 2 >= total || listThenSteps(text) ? splitParagraph(text) : splitNamedList(text);
      }),
    )(line.text);
    if (i === lines.length - 1 && !FAREWELL.test(pieces.at(-1) ?? '')) pieces.push(...(pieces.pop() ?? '').split(SIGN_OFF));
    return pieces.map((text, j) => ({ ...line, text: j > 0 ? text.replace(LEADING_MARKS, '') : text, tail: j === pieces.length - 1 ? line.tail : '' })).filter((l) => l.text && !NOISE.test(l.text));
  });
}

const isSignature = (text: string) =>
  /^(?:[א-ת'׳]{2,}[.!]?|(?:שלך|אמא|אימא|סבתא|דודה|אוהבת|ממני)[\s,]+[א-ת'׳]+[.!]?)$/.test(text) && !VERB_START.test(text) && !looksLikeIngredient(text) && !isHeading(text) && !isAmount(text);

/** מוציא מסוף ההודעה את המילים האישיות: "תגידי איך יצא, נשיקות" */
function takeFarewell(lines: Line[]): string[] {
  const words: string[] = [];
  const cooked = (l?: Line) => !!l && (hasVerb(l.text) || isTime(l.text) || FAREWELL.test(l.text) || /[.!]$/.test(l.text));
  // "דליה" או "אמא שלך" אחרי השלב האחרון: החתימה של מי ששלחה
  const signed = lines.at(-1);
  if (signed && cooked(lines.at(-2) ?? lines[0]) && lines.length > 1 && isSignature(signed.text)) words.unshift(lines.pop()!.text + signed.tail);
  const personal = (text: string) => FAREWELL.test(text) || (text.endsWith('?') && !isHeading(text));
  while (lines.length > 1 && personal(lines.at(-1)!.text) && wordCount(lines.at(-1)!.text) <= 12) {
    const { text, tail } = lines.pop()!;
    words.unshift(text + tail);
  }
  return words;
}

/** "170 מעלות 50 דקות" ו"ועוד 2 דקות" נפתחים במספר, והם שלב ולא מצרך */
const TIME_FIRST = new RegExp(`^(?:ו?עוד\\s+)?(?:כ-?)?(?:(?:1[2-9]0|2[0-5]0)\\s+(?:כ-?)?)?(?:${DURATION}|\\d+ מעלות)`);
const isTime = (text: string) => TIME_FIRST.test(text);

/** המצרך שנזכרו בו, או null. "ועוד 10 דקות בתנור" הוא לא מצרך */
function rememberedIngredient(text: string): string | null {
  const rest = text.replace(REMEMBERED, '');
  return rest !== text && looksLikeIngredient(rest) && !isTime(rest) ? rest.replace(/[.!]$/, '') : null;
}

/**
 * כמה מתכונים שנשלחו בהודעה אחת. חותכים רק כשאחרי הכנה מגיע שם, ואחריו שוב מצרכים והכנה.
 * "ציפוי שוקולד" או "לקרם" הם המשך של אותו מתכון.
 */
export function splitRecipes(raw: string): string[] {
  const rows = raw.split(/\r?\n/).map((row) => ({ row, text: cleanLine(row.replace(CHAT_PREFIX, '')) }));
  /** "וגם העוף: 1 עוף שלם, 2 לימונים": שם ורשימה באותה שורה */
  const isNamedList = (t: string) => {
    const m = t.match(/^([^:]{2,40}):\s+(.+)$/);
    return !!m && !isHeading(t) && !partHeader(m[1]) && !PART_NAME.test(m[1]) && isPlainName(m[1]) && dishNameIn(withoutHello(m[1])) !== '' && splitInlineList(m[2]).length > 1;
  };
  const filled = rows.flatMap(({ text }, i) => (text && !NOISE.test(text) ? [i] : []));
  const text = (n: number) => rows[filled[n]]?.text ?? '';
  const isStep = (t: string) => VERB_START.test(t) || headingRest(t, STEP_HEADINGS) !== null;
  const isItem = (t: string) => looksLikeIngredient(t) && !isTime(t);
  const isName = (t: string) => wordCount(t) <= 6 && !isStep(t) && !isItem(t) && !isHeading(t) && !isInfoLine(t) && !isChatter(t) && !FAREWELL.test(t) && !/^ל[א-ת]+:$/.test(t) && !PART.test(t.replace(/:$/, '')) && !PART_NAME.test(t);
  const lastStep = filled.map((i) => isStep(rows[i].text)).lastIndexOf(true);
  const cuts = [0];
  const MOST = 6;
  let cooked = false;
  for (let n = 0; n < filled.length; n++) {
    const list = headingRest(text(n + 1), INGREDIENT_HEADINGS) !== null || (isItem(text(n + 1)) && (isItem(text(n + 2)) || isItem(text(n + 3))));
    if (cooked && cuts.length < MOST && ((list && lastStep > n && isName(text(n))) || isNamedList(text(n)))) {
      cuts.push(filled[n]);
      cooked = false;
    }
    cooked ||= isStep(text(n)) || listThenSteps(text(n));
  }
  return cuts.map((from, i) => rows.slice(from, cuts[i + 1]).map((r) => r.row).join('\n'));
}

/** "א. לטגן", "ב. לבשל": מספור באותיות. רק כשיש גם א' וגם ב' בתחילת שורה, כי "ג. לביבות" לבד הוא לא מספור */
function lettersToNumbers(raw: string): string {
  const letters = [...raw.matchAll(/^[ \t]*([א-י])['׳]?[.)][ \t]+/gm)].map((m) => m[1]);
  return letters.includes('א') && letters.includes('ב') ? raw.replace(/^([ \t]*)([א-י])['׳]?[.)][ \t]+/gm, (_, space, letter) => `${space}${'אבגדהוזחטי'.indexOf(letter) + 1}. `) : raw;
}

export function parseRecipeText(raw: string): ParsedRecipeText {
  const lines = toLines(lettersToNumbers(raw));
  const farewell = takeFarewell(lines);
  const body = lines.map((l) => l.text).join('\n');
  const result: ParsedRecipeText = {
    title: '',
    ingredients: [],
    steps: [],
    notes: '',
    servings: servingsIn(body),
    prepMinutes: minutesAfter(body, '(?:זמן ה?הכנה|זמן ה?עבודה|זמן כולל|זמן|ה?הכנה)') ?? bareDuration(lines),
    cookMinutes: minutesAfter(body, '(?:זמן\\s+)?(?:ה?בישול|ה?אפייה)'),
    listed: false,
    said: [],
  };
  const notes: string[] = [];
  const unsorted: Line[] = [];
  const remembered: string[] = [];
  /** השם מתוך הברכה ("המתכון של העוגה"), למקרה שאין שם אחר */
  let nickname = '';
  let section: Section = 'none';
  const toIngredients = (line: string) => splitInlineList(withoutTake(line)).map((l) => (isHeaderLine(l) ? l : amountFirst(l.replace(/\s*[-–:+!,]+$/, ''))));
  const isList = (line: string) => {
    const text = withoutTake(line);
    // "לוקחים 3 תפוחי אדמה ומגררים" הוא שלב
    return !VERB_START.test(text) && (text === line || !hasVerb(text)) && !takesTime(text) && (splitInlineList(text).length > 1 || looksLikeIngredient(text));
  };
  const lastUseful = lines.map((l) => isList(l.text) || VERB_START.test(l.text)).lastIndexOf(true);
  /** "2 לימונים, כף פפריקה, שעה וחצי 180": מהזמן והלאה זה כבר שלב */
  const addItems = (line: string) => {
    const items = toIngredients(line);
    const time = items.findIndex((item) => isTime(item));
    result.ingredients.push(...(time < 0 ? items : items.slice(0, time)));
    if (time >= 0) result.steps.push(items.slice(time).join(', '));
  };
  let cooking = false;

  for (const [i, line] of lines.entries()) {
    let { text } = line;
    // "חצי שעה" בין השלבים היא כמה מחכים, ולא כמה זמן לוקח המתכון
    if (isInfoLine(text) && !((section === 'steps' || line.numbered) && isTime(text))) continue;
    // "2 כוסות פול יבש, השרית לילה?" הוא מצרך, גם כשהוא נשאל
    if (text.endsWith('?') && isAmount(text.split(' ', 1)[0]) && hasMeasure(text)) text = text.slice(0, -1);

    // "מצרכים לבצק:" פותח מצרכים וגם נותן כותרת לחלק
    const forPart = text.match(INGREDIENTS_FOR);
    if (forPart) {
      section = 'ingredients';
      result.listed = true;
      const [, part, list] = forPart;
      // "מצרכים לעוגת תפוחים:" אומר גם את השם
      const name = PART_NAME.test(part.slice(1)) ? '' : withoutFor(part) !== part ? withoutFor(part) : nameInside(part.replace(/^.*\sשל\s+/, ''));
      if (!result.title && name) result.title = name;
      else result.ingredients.push(`${part}:`);
      if (list) addItems(list);
      continue;
    }
    const ing = headingRest(text, INGREDIENT_HEADINGS);
    if (ing !== null) {
      section = 'ingredients';
      result.listed = true;
      // "1,5 כוסות" הוא מספר אחד
      if (ing) result.ingredients.push(...ing.split(/\s*[,،](?!\d)\s*|\s+[,،]\s*/).filter(Boolean).flatMap(splitAmounts).map((l) => l.replace(/(?<=\D)\.$/, '')));
      continue;
    }
    const step = headingRest(text, STEP_HEADINGS);
    if (step !== null) {
      section = 'steps';
      if (step) result.steps.push(step);
      continue;
    }
    const note = headingRest(text, NOTE_HEADINGS);
    if (note !== null) {
      section = 'notes';
      if (note) notes.push(note + line.tail);
      continue;
    }

    const late = rememberedIngredient(text);
    if (late) {
      remembered.push(...toIngredients(late));
      continue;
    }

    /** עוד לא התחילו לבשל: כאן מברכים, מספרים, ואומרים איך קוראים למתכון */
    cooking ||= section !== 'none' || line.numbered || VERB_START.test(text);
    // "ראש חודש שמח" הוא ברכה, גם אם "ראש" הוא מידה
    if (!cooking && ONLY_PRAISE.test(text)) {
      notes.push(text + line.tail);
      continue;
    }
    if (!cooking && isChatter(text) && (!looksLikeIngredient(text) || !/[א-ת]/.test(withoutHello(text)))) {
      const { hello, rest } = splitGreeting(text);
      const name = nameInside(hello);
      const short = name ? '' : nicknameIn(hello);
      result.title ||= name;
      nickname ||= short;
      // "היי אמא, הנה המתכון לעוגה" כבר אמר הכול. אם סיפרו שם עוד משהו, הסיפור נכנס להערות ולא נזרק
      const said = withoutHello(hello).split(' ').filter((w) => !isTalk(w) && !/^ו?[הל]?מתכון:?$/.test(w)).length - wordCount(name || short);
      if (said > 1 && !(hello.endsWith('?') && wordCount(hello) <= 6)) {
        result.said.push(hello);
        notes.push(hello.trim() + (rest ? '' : line.tail));
      }
      if (!rest) continue;
      text = rest;
    }
    // "פסטה, עגבניות, מוצרלה" הוא שם כשמתחתיו כל מצרך כתוב בשורה משלו עם כמות
    const listed = isFoodList(text) && !(i === 0 && lines.slice(1, 4).filter((l) => quantityIn(l.text) !== null).length > 1);
    const unnamed = !cooking && !result.title && unsorted.length === 0 && !looksLikeIngredient(text) && !listed && !PART.test(text.replace(/\s*[-–:]+$/, ''));
    // "בננה קפואה, כף חמאת בוטנים, חצי כוס חלב": הרשימה התחילה בלי שם
    if (unnamed && /,$/.test(text) && isIngredientOnly(text) && !isChatter(text)) {
      unsorted.push({ ...line, text: text.slice(0, -1) });
      continue;
    }
    // "שקשוקה - 2 כוסות רסק", "2 כוסות אורז:": כמות היא אף פעם לא חלק מהשם
    const amount = unnamed && !isChatter(text) ? amountInName(text) : -1;
    if (amount >= 0) {
      const words = text.split(' ');
      const name = words.slice(0, amount).join(' ').replace(/\s*[-–+,:]+$/, '');
      if (isPlainName(name)) result.title = tidyTitle(withoutFor(name));
      else if (name) notes.push(name);
      unsorted.push({ ...line, text: words.slice(amount).join(' ').replace(/\s*[-–:]+$/, '') });
      continue;
    }
    // "שקית תערובת? לא צריך!": מה שלא צריך לא נכנס לרשימת הקניות
    if (/[א-ת]\?\s+(?:לא|אין)(?![א-ת])/.test(text)) {
      notes.push(text + line.tail);
      continue;
    }
    // "(הכי קל!)" מתחת לשם, לפני שהתחילה הרשימה
    if (!cooking && unsorted.length === 0 && result.title && /^\([^)\d]*\)$/.test(text) && !looksLikeIngredient(text.slice(1, -1))) {
      notes.push(text.slice(1, -1) + line.tail);
      continue;
    }
    // "ירושלמי אמיתי: קוגל. מקרמלים סוכר": קודם אמרו איזה, ורק אחר כך מה
    if (!cooking && unsorted.length === 0 && result.title && /\.$/.test(text) && wordCount(text) <= 3 && isIngredientOnly(result.title) && !isIngredientOnly(text) && isPlainName(text.slice(0, -1))) {
      notes.push(result.title);
      result.title = tidyTitle(text.slice(0, -1));
      continue;
    }
    if (unnamed) nickname ||= nicknameIn(text);
    // "לוקחת חזה עוף, פורסת דק" הוא כבר השלב הראשון
    const taking = withoutTake(text) !== text && hasVerb(text);
    if (unnamed && !taking && isPlainName(text) && !nicknameIn(text)) {
      result.title = (/מתכון/.test(text) && nameInside(text)) || tidyTitle(withoutFor(withoutHello(text))) || text;
      continue;
    }

    // "רונית נתנה לי את המתכון לעוגיות טחינה שאהבת": סיפור קטן לפני המצרכים. הוא לא שלב, והשם לפעמים בתוכו.
    // אחרי שהרשימה התחילה זה כבר לא סיפור, אלא שלב שנפתח במילה שלא הכרנו
    if (!cooking && !taking && unsorted.length < 2 && (unnamed || wordCount(withoutNote(text)) > 7) && !isList(text) && lastUseful > i) {
      result.title ||= nameInside(text);
      result.said.push(text + line.tail);
      notes.push(text + line.tail);
      continue;
    }

    const next = lines[i + 1]?.text;
    const part = partHeader(text, next) ?? text;
    // אחרי ההכנה של הבצק מגיעים "למילוי:" והמצרכים שלו
    if (section === 'steps' && part !== text && next && looksLikeIngredient(next) && !isTime(next)) section = 'ingredients';
    if (section === 'ingredients') {
      // לפעמים אחרי המצרכים מגיעים שלבים בלי כותרת
      if (looksLikeStep(text) && !looksLikeIngredient(text) && splitInlineList(text).length === 1) {
        section = 'steps';
        result.steps.push(text);
      } else if (isHeaderLine(part)) result.ingredients.push(part);
      else addItems(text);
    } else if (section === 'steps') result.steps.push(part);
    else if (section === 'notes') notes.push(text + line.tail);
    else unsorted.push({ ...line, text: part });
  }

  // בלי כותרות בכלל: ניחוש לפי צורת השורה. מהשלב הראשון והלאה הכול שלבים
  // כל אלה נכתבו לפני הכותרת "הכנה", אם הייתה
  const headed = result.steps.splice(0);
  let inSteps = false;
  const lastVerb = unsorted.map((l) => VERB_START.test(l.text)).lastIndexOf(true);
  for (const [i, { text, numbered }] of unsorted.entries()) {
    // אחרי ההכנה התחילה עוד רשימה: "ציפוי שוקולד", 100 גרם שוקולד, חצי כוס שמנת
    const item = (l?: Line) => !!l && !l.numbered && looksLikeIngredient(l.text) && !isTime(l.text);
    if (inSteps && item(unsorted[i]) && item(unsorted[i + 1])) {
      inSteps = false;
      if (PART_NAME.test(result.steps.at(-1) ?? '')) result.ingredients.push(`${result.steps.pop()!.replace(/:$/, '')}:`);
    }
    // "קצת יין מתוק או רום" בתוך הרשימה: אין כמות ואין פועל, וההכנה עוד לפנינו
    const listing = i > 0 && wordCount(text) <= 8 && !hasVerb(text) && !takesTime(text) && lastVerb > i;
    const short = (wordCount(withoutNote(text)) <= 4 || listing) && !numbered && !VERB_START.test(text) && !isTime(text);
    if (!inSteps && (isList(text) || short) && !isTime(text)) addItems(text);
    else {
      inSteps = true;
      result.steps.push(text);
    }
  }

  result.steps.push(...headed);

  result.title ||= tidyTitle(nickname.replace(/\?+$/, '')) || [...notes, ...farewell].map(nameInside).find(Boolean) || nameInFirstStep(result.steps[0]);
  // "סלט קינואה חגיגי ל-6"
  const many = result.title.match(new RegExp(`^(\\S.*?)\\s+ל[-־]?(\\d{1,2})(?:\\s+(?:${PEOPLE}))?$`));
  if (many) {
    result.title = many[1];
    result.servings ??= Number(many[2]);
  }
  // "חלה של רבקי (יוצא 3 חלות)": כמה יוצא הוא הערה, ולא חלק מהשם
  const yields = result.title.match(/^(\S.*?)\s*\(((?:יוצא\S*\s+)?(?:כ[-־]?)?\d+ [^()]+)\)$/);
  if (yields) {
    result.title = yields[1];
    notes.unshift(yields[2]);
  }
  result.ingredients.push(...remembered);
  // "תחתית זהובה מובטחת!", "אין על זה בחנוכה": אחרי ההכנה כבר מדברים. לפעמים רק שם נאמר השם
  const isRemark = (text: string) => !hasVerb(text) && !isTime(text) && (!/\d/.test(text) || /קלוריות/.test(text)) && !isHeaderLine(text) && (text.endsWith('!') || isChatter(text) || FAREWELL.test(text) || /^(?:אין על|זה|האמת|עם \S+ זה)(?![א-ת])|קלוריות/.test(text));
  const takeRemarks = () => {
    while (result.steps.length > 1) {
      const last = result.steps.at(-1)!;
      const first = last.split(',')[0];
      const name = !result.title && !hasVerb(last) && !isTime(last) && amountInName(last) < 0 && !looksLikeIngredient(last) && !isIngredientOnly(first) && isPlainName(first) ? tidyTitle(first) : '';
      if (!name && !isRemark(last)) break;
      result.title ||= name;
      farewell.unshift(result.steps.pop()!);
    }
  };
  takeRemarks();
  // כל ההכנה בפסקה אחת: מחלקים למשפטים, כי במצב בישול רואים שלב אחד בכל פעם
  if (result.steps.length === 1 && !lines.some((l) => l.numbered)) {
    result.steps = splitSteps(result.steps[0]);
    takeRemarks();
  }
  // פסקה ארוכה ואחריה רק משפט קטן: גם אותה מחלקים
  const sentences = (step: string) => step.split(/[^\d][.!]\s/).length;
  if (result.steps.length === 2 && !lines.some((l) => l.numbered)) result.steps = result.steps.flatMap((s) => (sentences(s) > 3 ? splitSteps(s) : [s]));
  // כמה שלבים ממוספרים בשורה אחת
  result.steps = mergeStepHeaders(
    result.steps.flatMap((s) => (/\s\d+[.)]\s/.test(s) ? s.split(/\s(?=\d+[.)]\s)/).map(cleanLine).filter(Boolean) : [s])),
  );
  result.notes = [...notes, ...farewell].join('\n');
  return result;
}

/** "את הג'חנון מכינים מקילו קמח": השם בתוך השלב הראשון. "את העוף שמים בתבנית" הוא מצרך */
function nameInFirstStep(step = ''): string {
  const name = /^את ה/.test(step) ? nameInside(step) : '';
  return isIngredientOnly(name) ? '' : name;
}

/** "הנה המתכון לעוגת תפוחים שביקשת" הוא "עוגת תפוחים" */
const nameInside = (text: string): string => tidyTitle(dishNameIn(text));

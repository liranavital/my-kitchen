/**
 * קריאת טקסט חופשי של מתכון (בדרך כלל הודעת WhatsApp) וחלוקה שלו לשם, מצרכים, שלבים והערות.
 * העיקרון: שורה שלא ברור לאן היא שייכת נכנסת למקום הסביר, ואף פעם לא נזרקת.
 */
import { dishNameIn, isChatter, isTalk, withoutHello } from './dishName';
import { MEASURE, splitAmounts, splitNamedList, splitParagraph, splitSteps, VERB_START, VERBS, withoutTake } from './paragraph';
import { isHeaderLine, parseIngredient } from './scale';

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
}

type Section = 'none' | 'ingredients' | 'steps' | 'notes';

/* ---------- ניקוי ---------- */

const EMOJI = '\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\uFE0F\\u200d\\u20E3';
const LEADING_MARKS = new RegExp(`^[\\s${EMOJI}•·▪◦●○■□✓✔☐☑*\\->–—_~]+`, 'u');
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
/** שורות שהן לא חלק מהמתכון */
const NOISE = /^(?:הועבר(?:ה)?(?: פעמים רבות)?|forwarded(?: many times)?|<?ההודעה נערכה>?|<?המדיה (?:לא נכללה|הושמטה)>?|<media omitted>|נשלח באהבה מ.*|המתכון המקורי:?.*|(?:ו?(?:שיהיה )?(?:בהצלחה(?: רבה)?|בתי?אבון)[\s!.,]*)+(?:(?:אמא|אימא|יקרה|לך|לכם|לכולם)[\s!.,]*)*|https?:\/\/\S+)$/i;

/** מאכלים שמתחילים ב-ל', כדי ש"מתכון לחמניות" לא יהפוך ל"חמניות" */
const STARTS_WITH_LAMED = /^(?:לביב|לחמני|לחם|לחוח|לזני|לאפ|לטקס|לאטקס|לקט|לקרד|לימונ|לפתן)/;

/** שם נקי: בלי "מתכון ל...", בלי גרשיים מסביב ובלי סימן בסוף */
export function tidyTitle(raw: string): string {
  let t = cleanLine(raw)
    .replace(/^(?:שם המתכון|שם)\s*[:\-–]\s*/, '')
    .replace(/^(?:(?:אז|ככה|טוב|נו)\s+)+/, '')
    .replace(/^(?:בשביל|כדי להכין)\s+/, '');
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

/** "לבצק:" כשלב בפני עצמו היה מסך ריק במצב בישול. מצרפים אותו לשלב שאחריו */
export function mergeStepHeaders(steps: string[]): string[] {
  const out: string[] = [];
  let header = '';
  for (const s of steps) {
    if (isHeaderLine(s)) {
      header = header ? `${header} ${s}` : s;
      continue;
    }
    out.push(header ? `${header} ${s}` : s);
    header = '';
  }
  return header ? [...out, header] : out;
}

/* ---------- זיהוי ---------- */

const INGREDIENT_HEADINGS = /^(?:ה?מצרכים|ה?מרכיבים|ה?רכיבים|ה?חומרים|מה (?:ש)?צריך|מה צריכים|צריך|קניות)(?:\s+(?:שצריך|למתכון))?/;
const STEP_HEADINGS =
  /^(?:אופן ה?הכנה|אופן ה?עשייה|הוראות ה?הכנה|הוראות|[הל]?הכנה|שלבי ה?הכנה|שלבים|איך (?:מכינים|עושים|להכין)(?: את זה)?|ככה מכינים|דרך ה?הכנה|תהליך ה?הכנה|מהלך ה?הכנה|סדר ה?פעולות)/;
const NOTE_HEADINGS = /^(?:הערות|הערה|טיפים|טיפ|סודות|ה?סוד|חשוב|שימי לב|שימו לב)(?: של אמא| ממני| שלי)?/;
/** "ציפוי שוקולד" אחרי ההכנה הוא עוד חלק של אותו מתכון, ולא מתכון נוסף */
const PART_NAME = /^ה?(?:בצק|מילוי|קרם|רוטב|ציפוי|קישוט|תיבול|מרינדה|בסיס|תחתית|זיגוג|סירופ|קצפת|פירורים|מעטפת|בלילה|שכבה|תוספת)(?![א-ת])/;
const PART = /^ל(?:בצק|מילוי|קרם|רוטב|ציפוי|קישוט|הגשה|תיבול|מרינדה|עוגה|בסיס|תחתית|זיגוג|סירופ|קצפת|פירורים|קציצות|סלט|מרק|בשר|עוף|אורז|מעטפת|בלילה|טיגון|הברשה|ציפוי העליון|שכבה.*)$/;

/** מחזיר null כשזו לא כותרת, '' ככותרת לבד, או את מה שכתוב אחרי הנקודתיים */
function headingRest(line: string, re: RegExp): string | null {
  const m = line.match(re);
  if (!m) return null;
  const rest = line.slice(m[0].length).trim();
  if (/^[:：?!\-–.\s]*$/.test(rest)) return '';
  const inline = rest.match(/^\??\s*[:：]\s*(.+)$/) ?? rest.match(/^\s*[-–]\s+(.+)$/);
  return inline ? inline[1].trim() : null;
}

function looksLikeIngredient(line: string): boolean {
  if (VERB_START.test(line) || line.endsWith('?')) return false;
  const words = line.split(' ').length;
  if (parseIngredient(line).qty !== null && words <= 8) return true;
  if (/לפי הטעם|קורט|קמצוץ|מעט|לקישוט|לטיגון|להברשה/.test(line) && words <= 7) return true;
  return MEASURE.test(line) && words <= 8;
}

/** שורה ארוכה היא בדרך כלל שלב, חוץ ממצרך מפורט שנפתח בכמות */
const looksLikeStep = (line: string) => VERB_START.test(line) || (line.split(' ').length > 9 && parseIngredient(line).qty === null);

/** "3 ביצים, כוס סוכר, 2 כוסות קמח" בשורה אחת, גם בלי פסיקים. "2 כוסות קמח, מנופה" נשאר כמו שהוא */
function splitInlineList(line: string): string[] {
  const parts = line.split(/\s*[,،;]\s+/).filter(Boolean);
  const real = parts.filter((p) => looksLikeIngredient(p) || splitAmounts(p).length > 1).length;
  // "קילו סולת, מים, שמן": מילים קצרות בין פסיקים הן רשימה גם כשרק לאחת יש כמות
  const short = parts.length > 2 && parts.every((p) => wordCount(p) <= 3 && !VERB_START.test(p));
  const items = ((real >= 2 && real * 2 >= parts.length) || (real > 0 && short) ? parts : [line]).flatMap(splitAmounts);
  return items.length > 1 ? items.map((p) => p.replace(/\.$/, '')) : items;
}

/** "קמח - 2 כוסות" הופך ל"2 כוסות קמח", כדי שאפשר יהיה לחשב מחדש לפי מנות */
function amountFirst(line: string): string {
  const m = line.match(/^([א-ת][^\d,:]*?)\s*[-–:]\s*(.+)$/);
  if (!m || m[2].split(' ').length > 3) return line;
  return parseIngredient(m[2]).qty !== null || MEASURE.test(` ${m[2]}`) ? `${m[2]} ${m[1]}` : line;
}

/* ---------- מנות וזמנים ---------- */

const PEOPLE = 'מנות|סועדים|איש|אנשים|נפשות';
const PIECES = 'יחידות|פרוסות|עוגיות|לחמניות|קציצות|כדורים|לביבות|סופגניות|מאפים|חתיכות';
const COMES_OUT = 'יוצא(?:ים|ות)?|מתקבל(?:ים|ות)?';
const AMOUNT = '(\\d+)(?:\\s*[-–]\\s*\\d+)?';

function servingsIn(text: string): number | undefined {
  const m =
    text.match(new RegExp(`${AMOUNT}\\s*(?:${PEOPLE})(?![א-ת])`)) ??
    text.match(/(?:מנות|כמות)\s*[:\-–]\s*(\d+)/) ??
    // "2 פרוסות לחם" הוא מצרך. רק "ל-30 עוגיות" או "יוצא 30 עוגיות" הם כמות
    text.match(new RegExp(`(?:^|[\\s(])(?:ל|כ|לכ|${COMES_OUT})[-־\\s]*(?:כ-?)?${AMOUNT}\\s*(?:${PIECES})(?![א-ת])`, 'm'));
  const n = m ? Number(m[1]) : 0;
  return n > 0 && n < 200 ? n : undefined;
}

const HOURS = 'שעתיים וחצי|שעתיים|שעה וחצי|שעה ורבע|שלושת רבעי שעה|חצי שעה|רבע שעה|שעה|\\d+\\s*(?:שעות|ש[\'׳])';
const MINUTES = '\\d+(?:\\s*[-–]\\s*\\d+)?\\s*(?:דקות|דק[\'׳]?)';
const DURATION = `(?:(?:${HOURS})(?:\\s*ו[-־\\s]*(?:${MINUTES}))?|${MINUTES})`;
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
    `(?:ל|כ|לכ|${COMES_OUT})[-־\\s]*(?:כ-?)?${AMOUNT}\\s*(?:${PIECES})|(?:מספר\\s+)?(?:מנות|כמות)\\s*[:\\-–]\\s*\\d+.*|` +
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
  for (const { text } of lines) {
    const part = isInfoLine(text) && text.split(/\s*[·|•]\s*/).map(cleanLine).find((p) => new RegExp(`^${DURATION}$`).test(p));
    if (part) return toMinutes(part);
  }
  return undefined;
}

/* ---------- החלוקה עצמה ---------- */

/** מילים אישיות שסוגרות הודעה. הן לא שלב, אבל גם לא לזריקה: הן נכנסות להערות */
const FAREWELL = /^(?:ו?בהצלחה|ו?בתי?אבון|תי?הנ[יו]|נשיקות|חיבוק|אוהבת?|מקווה|תגידי|ת?ספרי|מחכה|תודה|טעים|יאמי|שבת שלום|חג שמח|לילה טוב|אם יש שאלות|תתקשרי|תצלמי|יאללה|ביי|להתראות|נתראה|מתי|ו?זהו|באהבה|המון (?:אהבה|נשיקות))(?![א-ת])/;
/** "אה וגם 2 ביצים", "שכחתי, צריך גם חצי כוס שמן": מצרך שנזכרו בו מאוחר */
const REMEMBERED = /^(?:(?:אה+|אוי|אופס|רגע|סליחה|שכחתי|לכתוב|להגיד|ש?צריך|ו?גם|ו?עוד|ו?בנוסף)(?:[\s,.:!]+|$))+/;

const AMOUNT_HINT = /[\d¼½¾⅓⅔]/;

/**
 * "היי אמא, הנה המתכון: 2 כוסות קמח, 3 ביצים" היא ברכה שיש בה מתכון.
 * מחזיר את הברכה לבד ואת המתכון לבד, כדי ששום מצרך לא ילך לאיבוד.
 */
function splitGreeting(text: string): { hello: string; rest: string } {
  const parts = text.split(/([,:!]\s+)/);
  // "הנה המתכון לעוגה ל-12 מנות" היא עדיין ברכה
  const from = parts.findIndex((p) => MEASURE.test(p) || VERB_START.test(p) || (AMOUNT_HINT.test(p) && !p.includes('מתכון')));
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
const HEADING_OPENS = /(?:זמן|אופן|הוראות|שלבי|דרך|תהליך|מהלך)$/;
function splitHeadings(text: string): string[] {
  const parts: string[] = [];
  // "זמן הכנה: 20 דקות" לא נחתך לפני "הכנה:"
  for (const part of text.replace(SPOKEN_HEADINGS, '$1$2:').split(HEADING_INSIDE)) {
    if (HEADING_OPENS.test(parts.at(-1) ?? '')) parts.push(`${parts.pop()} ${part}`);
    else parts.push(part);
  }
  return parts;
}

const isHeading = (text: string) => [INGREDIENT_HEADINGS, STEP_HEADINGS, NOTE_HEADINGS].some((re) => headingRest(text, re) !== null);
const wordCount = (text: string) => text.split(' ').length;

function toLines(raw: string): Line[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(CHAT_PREFIX, ''))
    .map((l) => ({ text: cleanLine(l), tail: l.match(TRAILING_EMOJI)?.[0].trimEnd() ?? '', numbered: /^[\s*_\u200e\u200f]*(?:\d{1,2}\s*[.)](?!\d)|\d\uFE0F?\u20E3|שלב\s*\d)/.test(l) }))
    .filter((l) => l.text && !NOISE.test(l.text));

  const total = lines.reduce((n, l) => n + wordCount(l.text), 0);
  let headed = false;
  return lines.flatMap((line, i) => {
    const pieces = splitHeadings(line.text).flatMap((text) => {
      headed ||= isHeading(text);
      if (headed || line.numbered || wordCount(text) < 6 || isInfoLine(text)) return [text];
      // כשרוב ההודעה היא פסקה אחת, המתכון כולו שם
      return wordCount(text) * 2 >= total ? splitParagraph(text) : splitNamedList(text);
    });
    if (i === lines.length - 1) pieces.push(...(pieces.pop() ?? '').split(/\s+(?=ו?(?:בהצלחה|בתי?אבון)(?:\s+\S+){0,3}$)/));
    return pieces.map((text, j) => ({ ...line, text: j > 0 ? text.replace(LEADING_MARKS, '') : text, tail: j === pieces.length - 1 ? line.tail : '' })).filter((l) => l.text && !NOISE.test(l.text));
  });
}

/** מוציא מסוף ההודעה את המילים האישיות: "תגידי איך יצא, נשיקות" */
function takeFarewell(lines: Line[]): string[] {
  const words: string[] = [];
  const personal = (text: string) => FAREWELL.test(text) || (text.endsWith('?') && !isHeading(text));
  while (lines.length > 1 && personal(lines.at(-1)!.text) && wordCount(lines.at(-1)!.text) <= 12) {
    const { text, tail } = lines.pop()!;
    words.unshift(text + tail);
  }
  return words;
}

/** "170 מעלות 50 דקות" ו"ועוד 2 דקות" נפתחים במספר, והם שלב ולא מצרך */
const TIME_FIRST = new RegExp(`^(?:ו?עוד\\s+)?(?:כ-?)?(?:${DURATION}|\\d+ מעלות)`);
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
    if (cooked && list && lastStep > n && cuts.length < MOST && isName(text(n))) {
      cuts.push(filled[n]);
      cooked = false;
    }
    cooked ||= isStep(text(n));
  }
  return cuts.map((from, i) => rows.slice(from, cuts[i + 1]).map((r) => r.row).join('\n'));
}

export function parseRecipeText(raw: string): ParsedRecipeText {
  const lines = toLines(raw);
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
  };
  const notes: string[] = [];
  const unsorted: Line[] = [];
  const remembered: string[] = [];
  /** השם מתוך הברכה ("המתכון של העוגה"), למקרה שאין שם אחר */
  let nickname = '';
  let section: Section = 'none';
  const toIngredients = (line: string) => splitInlineList(withoutTake(line)).map(amountFirst);
  const isList = (text: string) => !VERB_START.test(text) && (splitInlineList(text).length > 1 || looksLikeIngredient(text));
  const lastList = lines.map((l) => isList(l.text)).lastIndexOf(true);
  let cooking = false;

  for (const [i, line] of lines.entries()) {
    let { text } = line;
    if (isInfoLine(text)) continue;

    // "מצרכים לבצק:" פותח מצרכים וגם נותן כותרת לחלק
    const forPart = text.match(new RegExp(`${INGREDIENT_HEADINGS.source}\\s+(?!למתכון)(ל[א-ת]{2,}[א-ת\\s]{0,20})\\s*:?$`));
    if (forPart) {
      section = 'ingredients';
      result.listed = true;
      result.ingredients.push(`${forPart[1].trim()}:`);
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
    if (!cooking && isChatter(text) && !looksLikeIngredient(text)) {
      const { hello, rest } = splitGreeting(text);
      const name = nameInside(hello);
      const short = name ? '' : (hello.match(/מתכון\s+של\s+ה([א-ת].*)$/)?.[1] ?? '');
      result.title ||= name;
      nickname ||= short;
      // "היי אמא, הנה המתכון לעוגה" כבר אמר הכול. אם סיפרו שם עוד משהו, הסיפור נכנס להערות ולא נזרק
      const said = withoutHello(hello).split(' ').filter((w) => !isTalk(w) && !/^ו?[הל]?מתכון:?$/.test(w)).length - wordCount(name || short);
      if (said > 1 && !(hello.endsWith('?') && wordCount(hello) <= 6)) notes.push(hello.trim() + (rest ? '' : line.tail));
      if (!rest) continue;
      text = rest;
    } else if (!cooking && !result.title && unsorted.length === 0 && !looksLikeIngredient(text) && wordCount(text) <= 7 && !PART.test(text.replace(/:$/, ''))) {
      result.title = (/מתכון/.test(text) && nameInside(text)) || tidyTitle(text) || text;
      continue;
    }

    // "רונית נתנה לי את המתכון לעוגיות טחינה שאהבת": סיפור קטן לפני המצרכים. הוא לא שלב, והשם לפעמים בתוכו
    if (!cooking && wordCount(text) > 7 && !isList(text) && !VERB_START.test(text) && lastList > i) {
      result.title ||= nameInside(text);
      notes.push(text + line.tail);
      continue;
    }

    const part = PART.test(text) ? `${text}:` : text;
    if (section === 'ingredients') {
      // לפעמים אחרי המצרכים מגיעים שלבים בלי כותרת
      if (looksLikeStep(text) && !looksLikeIngredient(text) && splitInlineList(text).length === 1) {
        section = 'steps';
        result.steps.push(text);
      } else if (isHeaderLine(part)) result.ingredients.push(part);
      else result.ingredients.push(...toIngredients(text));
    } else if (section === 'steps') result.steps.push(part);
    else if (section === 'notes') notes.push(text + line.tail);
    else unsorted.push({ ...line, text: part });
  }

  // בלי כותרות בכלל: ניחוש לפי צורת השורה. מהשלב הראשון והלאה הכול שלבים
  let inSteps = result.steps.length > 0;
  for (const [i, { text, numbered }] of unsorted.entries()) {
    // אחרי ההכנה התחילה עוד רשימה: "ציפוי שוקולד", 100 גרם שוקולד, חצי כוס שמנת
    const item = (l?: Line) => !!l && !l.numbered && looksLikeIngredient(l.text) && !isTime(l.text);
    if (inSteps && item(unsorted[i]) && item(unsorted[i + 1])) {
      inSteps = false;
      if (PART_NAME.test(result.steps.at(-1) ?? '')) result.ingredients.push(`${result.steps.pop()!.replace(/:$/, '')}:`);
    }
    const short = wordCount(text) <= 4 && !numbered && !VERB_START.test(text);
    if (!inSteps && (isList(text) || short)) result.ingredients.push(...toIngredients(text));
    else {
      inSteps = true;
      result.steps.push(text);
    }
  }

  result.title ||= tidyTitle(nickname) || [...notes, ...farewell].map(nameInside).find(Boolean) || '';
  result.ingredients.push(...remembered);
  // כל ההכנה בפסקה אחת: מחלקים למשפטים, כי במצב בישול רואים שלב אחד בכל פעם
  if (result.steps.length === 1 && !lines.some((l) => l.numbered)) {
    result.steps = splitSteps(result.steps[0]);
    while (result.steps.length > 1 && FAREWELL.test(result.steps.at(-1)!)) farewell.unshift(result.steps.pop()!);
  }
  // כמה שלבים ממוספרים בשורה אחת
  result.steps = mergeStepHeaders(
    result.steps.flatMap((s) => (/\s\d+[.)]\s/.test(s) ? s.split(/\s(?=\d+[.)]\s)/).map(cleanLine).filter(Boolean) : [s])),
  );
  result.notes = [...notes, ...farewell].join('\n');
  return result;
}

/** "הנה המתכון לעוגת תפוחים שביקשת" הוא "עוגת תפוחים" */
const nameInside = (text: string): string => tidyTitle(dishNameIn(text));

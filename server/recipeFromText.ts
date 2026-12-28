/**
 * דף שאין בו schema.org: בלוגים קטנים ואתרים ותיקים. מחפשים בטקסט את הכותרות "מצרכים" ו"אופן ההכנה",
 * וקוראים את מה שביניהן ואחריהן. מחמירים בכוונה: עדיף לבקש ממנה להעתיק מאשר למלא תפריט של אתר.
 */
import { STARTS_WITH_LAMED } from '../src/lib/ingredientName';
import { hasVerb, quantityIn, splitSteps, VERB_START } from '../src/lib/paragraph';
import { cleanLine, mergeStepHeaders, PART_WORDS, parseRecipeText } from '../src/lib/smartPaste';
import { detailsIn, isBareTime, isDetail, type Details } from './details';
import { servingsOf } from './fields';
import { openPage, pageLines, type Line } from './pageLines';

export interface FoundRecipe extends Details {
  ingredients: string[];
  steps: string[];
  notes: string;
  /** הכותרות שמעל המתכון, מהקרובה אליו */
  above: string[];
  /** יש בדף עוד מתכון, ולכן שם הדף הוא לא בהכרח השם של זה */
  another: boolean;
}

/* ---------- כותרות ---------- */

const LIST_WORD = '(?:(?:רשימת )?ה?(?:מצרכים|מרכיבים|רכיבים|חומרים|מוצרים)(?: (?:ה?דרושים|ה?נדרשים|שלנו))?|(?:אז )?מה (?:ש?צריך|צריכים)(?: להכין| לקנות)?|ingredients)';
const STEPS_WORD = '(?:אופן ה?(?:הכנה|עשייה)|(?:הוראות|שלבי|דרך|תהליך|סדר|מהלך) ה?הכנה|(?:הוראות|אופן|שלבי) ביצוע|הוראות|שלבים|ה?הכנה|(?:אז )?מה עושים|(?:אז )?איך (?:מכינים|עושים|להכין)(?: את (?:זה|ה[א-ת]+)| [א-ת ]{2,40}(?=\\?))?|instructions|directions|method|preparation)';
/** "מצרכים", "מצרכים לבצק:", "רכיבים (ל-6 מנות)" */
const LIST = new RegExp(`^${LIST_WORD}(?:\\s*(?:\\((.{1,40})\\)|[-–:]?\\s*(ל.{1,40})|ש(?:צריך|תצטרכו)|למתכון))?\\s*[-–:?]*$`, 'i');
const STEPS = new RegExp(`^${STEPS_WORD}(?:\\s*\\(.{1,40}\\))?\\s*[-–:?]*$`, 'i');
/** "הכנת הבצק:" פותחת את ההכנה, והיא גם שם של חלק בה */
const STEPS_OF = /^(?:(?:אופן )?הכנת|(?:אופן )?ההכנה של|מכינים את) ה[א-ת ]{2,24}\s*[-–:]?$/;
/** "מצרכים: 2 ביצים, כוס סוכר" בשורה אחת. "הכנה: 20 דקות" הוא זמן */
const INLINE = new RegExp(`^(${LIST_WORD}|${STEPS_WORD})\\s*:\\s+(?!כ?-?\\d+\\s*(?:דק|שע)|(?:חצי |רבע )?שע|ל[א-ת]+:?$)(.{8,})$`);
const NOTES = /^(?:הערות|הערה|טיפים|טיפ|סודות|ה?סוד|חשוב לדעת|שימו לב|כדאי לדעת)(?: ו(?:טיפים|הערות|המלצות))?(?: ל[א-ת ]{2,20}| של [א-ת ]{2,15}| שלי| חשוב(?:ים)?)?(?:\s*[:–-]\s*(.*)|\s*!?)$/;
/** ציוד, תזונה ותוכן עניינים: יש בהם מספרים, והם לא מצרכים */
const ASIDE = /^(?:ציוד|כלים|ערכ(?:ים|ם)? תזונתי|ערך תזונתי|סימון תזונתי|אלרגנים|תוכן ה?עניינים|מה בכתבה)/;
/** באתרים יש עוד שמות מאשר בהודעות */
const PART_NAME = new RegExp(`^ה?(?:${PART_WORDS}|מלית|שכבה|שכבת|תוספת|תוספות|קראמבל|גנאש|קרמל)(?![א-ת])`);

/* ---------- מה לא שייך ---------- */

/** מכאן ואילך זה כבר לא המתכון */
const END =
  /^(?:\d*\s*תגובות|תגובה|ה?(?:שאר|שארת|שאירו|וסף|וסיפו|וספת)\s+תגובה|כתיבת תגובה|כתבו תגובה|לתגובות|(?:עוד |ה?)?מתכונים\s*(?:נוספים|קשורים|דומים|אחרונים|מומלצים|שאולי|שיעניינו)?.{0,30}$|אולי (?:יעניין|תאהבו|תרצו)|אהבתם|נהניתם|ו?ב?תי?אבון|שתפו|שתף|שיתוף|לשיתוף|תגיות|תגים|תוויות|קטגוריות|קטגוריה|נושאים|פורסם|כל הזכויות|©|פוסטים|ה?פוסט ה?(?:קודם|בא)|לפוסט|כתבות|על הכותבת?|אודות|דירוג|דרגו|הנצפים|\d+\s*(?:צפיות|לייקים|דירוגים|המלצות)|שאלות (?:נפוצות|ותשובות)|מה (?:חשבתם|דעתכם)|הכנתם|ניסיתם|עוד (?:באתר|בנושא|ב))/;
/** שורות שנדחפות באמצע מתכון. הן יורדות, והמתכון ממשיך */
const NOISE =
  /^(?:פרסומת|מודעה|advertisement|ad|view this post on \w+|a post shared by .*|תוכן שיווקי|\(?צילו(?:ם|מי|מים)(?:[\s:].*)?|קרדיט.*|תמונה[\s:].*|הדפסה?|הדפיסו?.*|להדפסה.*|שמירה|שמרו.*|למועדפים|הוספה למועדפים|לחצו? כאן.*|קפצו ל.*|(?:קראו?|ראו|צפו) (?:עוד|גם).*|(?:זה |אולי )?(?:יכול|עשוי) לעניין .*|לעוד .*|למתכון (?:המלא|של|ל).*|לקריאה.*|רוצים (?:עוד|לקבל|ללמוד).*|אולי יעניין.*|(?:(?:ה?מצרך|ה?רכיב|ה?מרכיב|ה?פריט|ה?כמות|ה?יחידות?|ה?מידה|ה?משקל|ה?נפח|שם)(?: ה?הערות)?\s*)+|הוס(?:ף|יפו) .*לסל|.{0,12}(?:₪|ש"ח).{0,12})$/i;
const INVITE = /https?:|www\.|ניוזלטר|הירשמו|הרשמה|עקבו|(?:השאירו|הכניסו|הזינו).*(?:מייל|אימייל|פרטים)|(?:פייסבוק|אינסטגרם|וואטסאפ|ווטסאפ|טלגרם|יוטיוב)|הודפס מ|לסרטון/i;
/** מכאן זה כבר לא רשימת המצרכים: טיפים, ציוד, תזונה ומה שאחרי המתכון */
export const isPastList = (text: string) => ASIDE.test(text) || NOTES.test(text) || END.test(text);
export const isNoise = ({ text, link }: Line) => NOISE.test(text) || (text.length < 160 && INVITE.test(text)) || (link && /מתכו|כתב/.test(text));

const MOST_LINES = 80;
const words = (text: string) => text.split(' ').length;
const isList = (l: Line) => LIST.test(l.text);
export const isSteps = (l: Line) => STEPS.test(l.text) || STEPS_OF.test(l.text);
const isStep = (l?: Line) => !!l && (l.numbered || VERB_START.test(l.text) || (!l.level && hasVerb(l.text) && /[.!]$/.test(l.text)));
/** הערה בסוגריים לא נספרת: "200 מ\"ל יוגורט (ר' הערות לגרסה פרווה)" */
export const isItem = (l?: Line) => !!l && l.level < 7 && words(l.text.replace(/\s*\([^()]*\)/g, '')) <= 12 && !VERB_START.test(l.text) && quantityIn(l.text) !== null;

/** "3 כוסות דלעת, פרוסה גס": כאן זה תיאור, ולא פרוסה אחת */
const SLICED = /^פרוס(?:ה|ים|ות)? (?:גס|דק|לעיגול|לרצוע|לטבעות)/;
/** כמה מצרכים עם כמות יש כאן. "2 ביצים, כוס סוכר" הם שניים */
const amounts = (lines: Line[]) => lines.flatMap(({ text }) => text.split(/,\s+/)).filter((t) => words(t) <= 10 && quantityIn(t) !== null && !SLICED.test(t)).length;

/** "2 תבניות אינגליש קייק" כתוב לפעמים בראש הרשימה. "תבנית ביצים" ו"תבנית בצק פריך" קונים */
export const isPan = (text: string) => /^(?:\d+ )?תבני(?:ת|ות) (?:\d|ב?קוטר|ב?גודל|באורך|אינגליש|(?:מלבני|עגול|ריבועי|מרובע|קפיצי|סטנדרטי)(?:ת|ה|ות)(?![א-ת]))/.test(text) && !text.endsWith(':');

/** "למילוי", "הבצק", "לקראמבל": חלק של אותו מתכון, ולא מתכון נוסף */
const FOR_PART = /^ל[א-ת]{3,}(?: [א-ת"']+){0,3}\s*:?$/;
/** עוד מילים שמתחילות ב-ל' ואינן חלק, מעבר ל-STARTS_WITH_LAMED. בדף של אתר זה בדרך כלל כפתור: "לרכישה", "לפרטים" */
const NOT_FOR = /^(?:לפי |לרכיש|לקניי|להזמנ|לפרטים|לצפיי|להצטרפ|למנוי|לכל ה|לבנ|לפת|לחי)/;
export const isPart = (text: string) => PART_NAME.test(text) || (FOR_PART.test(text) && !STARTS_WITH_LAMED.test(text) && !NOT_FOR.test(text));
/** בלי הדגשה ובלי נקודתיים, "רוטב סויה" ו"בצק עלים" הם מצרכים ולא כותרות. שם שנשאר בין המצרכים הוא טעות קטנה, ומצרך שנעלם מרשימת הקניות גדולה */
const isPlainPart = (text: string) => isPart(text) && (/^[לה]/.test(text) || words(text) === 1);
const header = (text: string) => `${text.replace(/[\s:–-]+$/, '')}:`;

/* ---------- קריאה ---------- */

/** "מצרכים לבצק" הוא שם של חלק. "מצרכים (ל-6 מנות)" ו"מצרכים לתבנית 24" הם פרט: כמה מנות, או הערה */
function listHeading(text: string): { part: string; detail: string } {
  const [, inside, forWhat] = text.match(LIST) ?? [];
  const more = (inside ?? forWhat ?? '').replace(/[\s:?–-]+$/, '');
  return inside || /\d|מנות|סועדים|^ל(?:תבנית|צנצנת|מגש|סיר|כיכר|קערה)/.test(more) ? { part: '', detail: more } : { part: more, detail: '' };
}

/** "תבלינים: כף מלח, כפית כמון": שם של חלק, והמצרכים שלו באותה שורה. "קמח: 500 גרם, 4 כוסות" הוא מצרך אחד */
function inlinePart(text: string): string[] | null {
  const [, name, rest] = text.match(/^([א-ת ]{2,20}):\s+(.+?)\.?$/) ?? [];
  return rest && (isPart(name) || /^ה?תבלינים$/.test(name)) && amounts([{ text: rest, level: 0, link: false, numbered: false }]) > 1 ? [`${name}:`, ...itemsOf(rest)] : null;
}

/** שורה אחת ברשימה, או כמה מצרכים שנכתבו בה יחד */
function itemsOf(text: string): string[] {
  // "1 כוס + 2 כפות סוכר" הוא מצרך אחד
  if (!/[,;:]|\s[-–]\s/.test(text) || (quantityIn(text) !== null && amounts([{ text, level: 0, link: false, numbered: false }]) < 2 && !/^[^\d]*[:–-]\s/.test(text))) return [text];
  const { ingredients, steps, notes } = parseRecipeText(`מצרכים:\n${text}`);
  return ingredients.length > 0 && steps.length === 0 && !notes ? ingredients : [text];
}

export function readList(all: Line[]): { ingredients: string[]; notes: string[] } {
  // "מצרכים" בלי שם של חלק לא אומר כלום על מה שמתחתיו
  const lines = all.filter((l) => !isList(l) || listHeading(l.text).part);
  const ingredients: string[] = [];
  const notes: string[] = [];
  // חלונית עם שם המוצר, מיד אחרי השורה שכבר כתוב בה השם הזה. פעם אחת ובלי קישור זה יכול להיות מצרך, כמו "2 כפות אבקת סוכר" ואז "אבקת סוכר"
  const repeats = lines.map((l, i) => quantityIn(l.text) === null && words(l.text) > 1 && !!lines[i - 1]?.text.endsWith(` ${l.text}`));
  const isLabels = repeats.filter(Boolean).length > 1;
  lines.forEach((line, i) => {
    const { text, level } = line;
    const next = lines[i + 1];
    const quantity = quantityIn(text) !== null;
    if (isPan(text)) return void notes.push(text);
    const part = isList(line) ? null : inlinePart(text);
    if (part) return void ingredients.push(...part);
    if (repeats[i] && (line.link || isLabels)) return;
    const named = isList(line) ? listHeading(text).part : text;
    const opens = !!next && !quantity && words(named) <= 7;
    if (isList(line) || (opens && (/:$/.test(text) || (level > 0 && next.level === 0) || (isPlainPart(text) && isItem(next))))) ingredients.push(header(named));
    // "כל המצרכים בטמפרטורת החדר" חשוב לדעת, אבל זה לא מצרך
    else if (!quantity && words(text) > 10 && (words(text) > 16 || /[.!]$|מצרכים|מרכיבים/.test(text) || hasVerb(text))) notes.push(text);
    else ingredients.push(...itemsOf(text.replace(/(?<=\D)[.;,]$/, '')));
  });
  return { ingredients, notes };
}

/** "1. קוצצים 2. מטגנים" בשורה אחת. מספר נחשב רק אם הוא הבא בתור, ולכן "180. מוציאים" לא מבלבל */
export function splitNumbered(text: string): string[] {
  const parts: string[] = [];
  let from = 0;
  let next = 2;
  for (const m of text.matchAll(/(?<=^|[\s.!,])(\d{1,2})[.)]\s*(?=[^\d\s])/g)) {
    if (Number(m[1]) !== next || m.index === 0) continue;
    parts.push(text.slice(from, m.index));
    from = m.index;
    next++;
  }
  return parts.length ? [...parts, text.slice(from)].map(cleanLine).filter(Boolean) : [text];
}

function readSteps(lines: Line[]): string[] {
  const texts = lines.flatMap((l) => (l.level && words(l.text) <= 7 && !/[.!]$/.test(l.text) ? [header(l.text)] : splitNumbered(l.text)));
  const [only, ...more] = texts.filter((t) => !t.endsWith(':'));
  return mergeStepHeaders(only && more.length === 0 ? texts.flatMap((t) => (t === only ? splitSteps(t) : [t])) : texts);
}

/** אחרי ההכנה הדף ממשיך לקישורים ולתפריטים: רצף של שורות קצרות בלי נקודה בסוף */
const isShort = ({ text }: Line) => words(text) <= 5 && !/[.:!]$/.test(text) && !hasVerb(text);

/** "טעים גם קר" שייך למתכון. "הכותבת היא בעלת סדנאות בישול" לא */
const isTalk = ({ text }: Line) => !hasVerb(text) && !/\d\s*(?:דק|שע|מעלות|°)|שעה|לילה|מוכן|תנור|מקרר|מקפיא|(?<![א-ת])(?:קר|חם)(?![א-ת])|קרים|חמים|טעי|נשמר|להגיש|הגשה|מעל/.test(text);

/** שורות אחרונות שאין בהן שום הוראה */
function withoutTail(steps: Line[]): Line[] {
  const dotted = steps.filter((l) => /[.!]$/.test(l.text)).length * 2 >= steps.length;
  let end = steps.length;
  while (end > 1 && (steps[end - 1].level > 0 || steps[end - 1].link || isTalk(steps[end - 1]) || (dotted && isShort(steps[end - 1])))) end--;
  return steps.slice(0, end);
}

interface Section {
  kind: 'list' | 'steps';
  lines: Line[];
}

/** מהכותרת "מצרכים" והלאה: אילו שורות הן רשימה, אילו הכנה ואילו הערות, ואיפה הדף עובר לנושא אחר */
function sectionsAt(lines: Line[], from: number): { sections: Section[]; notes: string[]; headed: boolean; end: number } | null {
  const sections: Section[] = [{ kind: 'list', lines: [] }];
  const notes: string[] = [];
  let into: 'list' | 'steps' | 'notes' | 'aside' = 'list';
  let level = 7;
  let note = false;
  /** השם של החלק שאנחנו בתוכו, כשלכל חלק יש מצרכים והכנה משלו */
  let name: Line | undefined;
  let i = from;
  /** אחרי הרשימה מתחילים לבשל בלי שום כותרת */
  const headed = lines.slice(from, from + MOST_LINES).some(isSteps);
  const last = () => sections.at(-1)!;
  const cooked = () => sections.some((s) => s.kind === 'steps' && s.lines.length > 0);
  for (; i < lines.length && i < from + 2 * MOST_LINES; i++) {
    const line = lines[i];
    const { text } = line;
    if (isList(line)) {
      if (cooked() && last().kind === 'steps') {
        // "המילוי" ומתחתיו שוב "מצרכים": עוד חלק. שם אחר הוא כבר מתכון נוסף
        const title = last().lines.at(-1);
        const named = !!title?.level && isPart(title.text);
        if (!named && !listHeading(text).part) break;
        if (named) name = last().lines.pop();
        // לחלק הראשון יש שם באותה צורה, ממש מעל ה"מצרכים" שלו
        if (named && sections.length === 2 && title.level === lines[from - 1]?.level) for (const s of sections) s.lines.unshift(lines[from - 1]);
        sections.push({ kind: 'list', lines: named ? [title] : [] });
      }
      into = 'list';
      last().lines.push(line);
      continue;
    }
    if (isSteps(line)) {
      if (last().kind === 'list') sections.push({ kind: 'steps', lines: name ? [name] : [] });
      name = undefined;
      if (into !== 'steps') level = line.level || 7;
      into = 'steps';
      if (STEPS_OF.test(text)) last().lines.push({ ...line, level: line.level || 7 });
      continue;
    }
    if (END.test(text)) {
      if (cooked()) break;
      continue;
    }
    if (isNoise(line) || /^\d{1,2}[.)]?$/.test(text) || (into === 'steps' && line.link && !/[.!]$/.test(text))) continue;
    const tip = text.match(NOTES);
    if (tip && (line.level > 0 || tip[1] !== undefined || words(text) <= 3)) {
      if (tip[1]) notes.push(tip[1]);
      else if (cooked()) into = 'notes';
      note = !!tip[1];
      continue;
    }
    if (ASIDE.test(text) && words(text) <= 5) {
      if (cooked()) break;
      into = 'aside';
      continue;
    }
    if (into === 'aside') {
      if (!line.level || isDetail(text)) continue;
      into = 'list';
    }
    if (into === 'list') {
      if (last().lines.length > MOST_LINES) return null;
      if (!headed && isStep(line) && hasVerb(text) && !isItem(line) && amounts(last().lines) >= 3) {
        sections.push({ kind: 'steps', lines: [line] });
        into = 'steps';
      } else if (!isDetail(text)) last().lines.push(line);
    } else {
      // כותרת באותה חשיבות של "אופן ההכנה" שלא מתחיל בה שלב: הדף עבר לנושא אחר
      if (line.level && (text.endsWith('?') || (line.level <= Math.min(level, 6) && !isPart(text) && !isStep(lines[i + 1]) && !hasVerb(text)))) break;
      if (lines.length > i + 3 && lines.slice(i, i + 4).every(isShort)) break;
      // טיפ בתוך ההכנה נמשך עד השלב הבא
      if (into === 'notes' || (note && !isStep(line))) {
        if (line.level || notes.length > 8) break;
        notes.push(text);
      } else {
        note = false;
        last().lines.push(line);
        if (last().lines.length >= MOST_LINES) break;
      }
    }
  }

  return { sections, notes, headed, end: i };
}

/** המתכון שמתחיל בכותרת הזו, או null כשאין מתחתיה מתכון של ממש */
function readAt(lines: Line[], from: number): (FoundRecipe & { end: number }) | null {
  const read = sectionsAt(lines, from);
  if (!read) return null;
  const { sections, notes, headed, end } = read;
  const listed = sections.filter((s) => s.kind === 'list').map((s) => s.lines);
  const cooking = sections.filter((s) => s.kind === 'steps').map((s) => withoutTail(s.lines));
  // תוכן עניינים, או פסקה שמספרת על המצרכים: לא רשימה
  // "מוצרים" ו"הוראות" כתובים גם בחנות, ולכן שם צריך יותר משורה אחת של בישול
  const surely = headed && !/מוצרים|חומרים/.test(lines[from].text);
  if (amounts(listed.flat()) < 2 || cooking.flat().filter((l) => hasVerb(l.text)).length < (surely ? 1 : 2)) return null;
  if (listed.flat().filter((l) => words(l.text) > 10 && /\.$/.test(l.text)).length * 2 > listed.flat().length) return null;

  const { detail } = listHeading(lines[from].text);
  const lists = listed.map(readList);
  const details = detailsIn([...(detail ? [{ ...lines[from], text: detail }] : []), ...lines.slice(detailsFrom(lines, from), from), ...listed.flat(), ...lines.slice(from, end).filter((l) => isDetail(l.text) && !isBareTime(l.text))]);
  // "מצרכים (ל-15 לביבות)"
  if (!details.servings && /^ל?-?\s*(?:כ-?)?\d+(?:\s*[-–]\s*\d+)? [א-ת]{3,}$/.test(detail)) details.servings = servingsOf(detail) ?? undefined;
  const steps = cooking.flatMap(readSteps);
  if (steps.length === 0) return null;
  return {
    ingredients: lists.flatMap((l) => l.ingredients),
    steps,
    notes: [...(detail && !/מנות|סועדים/.test(detail) && !details.servings ? [detail] : []), ...lists.flatMap((l) => l.notes), ...notes].join('\n'),
    ...details,
    above: lines.slice(Math.max(0, from - 60), from).filter((l) => l.level && !l.link && l.text.length <= 120).map((l) => l.text).reverse(),
    another: false,
    end,
  };
}

/** הפרטים כתובים בין שם המתכון למצרכים */
function detailsFrom(lines: Line[], at: number): number {
  for (let i = at - 1; i >= Math.max(0, at - 60); i--) if (lines[i].level === 1) return i;
  return Math.max(0, at - 25);
}

function findIn(lines: Line[]): FoundRecipe | null {
  let tries = 12;
  for (let i = 0; i < lines.length; i++) {
    if (!isList(lines[i])) continue;
    if (tries-- === 0) return null;
    const found = readAt(lines, i);
    if (!found) continue;
    const { end, ...recipe } = found;
    const next = lines.findIndex((l, j) => j >= end && j < end + 100 && isList(l));
    return { ...recipe, another: next >= 0 && readAt(lines, next) !== null };
  }
  return null;
}

/** יש "אופן ההכנה", ומעליו רשימה עם כמויות שאף אחד לא קרא לה "מצרכים": מוסיפים לה את הכותרת */
function withListHeading(lines: Line[]): Line[] {
  const at = lines.findIndex((l, i) => isSteps(l) && isItem(lines[i - 1]));
  if (at < 0) return [];
  const listed = (l: Line) => !l.link && !isStep(l) && (isItem(l) || (words(l.text) <= 6 && l.level !== 1 && !/[.!?]$/.test(l.text)));
  let from = at;
  while (from > 0 && at - from < MOST_LINES && listed(lines[from - 1])) from--;
  const items = lines.slice(from, at).map((l) => isItem(l) && !isDetail(l.text) && !isPan(l.text));
  const first = items.indexOf(true);
  if (items.filter(Boolean).length < 3 || items.filter(Boolean).length * 2 < items.length - first) return [];
  from += first;
  // "מוצרים" בדף של חנות: כבר ניסינו לקרוא משם, וזה לא מתכון
  if (from > 0 && isList(lines[from - 1])) return [];
  if (from > 0 && isPart(lines[from - 1].text) && !lines[from - 1].link) from--;
  return [...lines.slice(0, from), { text: 'מצרכים', level: 7, link: false, numbered: false }, ...lines.slice(from)];
}

/** לשוניות: "מצרכים" ו"אופן ההכנה" כתובים זה ליד זה, והתוכן של שניהם מתחתיהם בלי כותרות */
const withoutTabs = (lines: Line[]): Line[] => (lines.some((l, i) => isSteps(l) && i > 0 && isList(lines[i - 1])) ? lines.filter((l) => !isSteps(l)) : []);

/** שתי עמודות, וההכנה כתובה בקוד לפני המצרכים: מחליפים ביניהן */
function listBeforeSteps(lines: Line[]): Line[] {
  const steps = lines.findIndex(isSteps);
  const from = lines.findIndex((l, i) => i > steps && isList(l));
  if (steps < 0 || from < 0 || from - steps > MOST_LINES || lines.slice(from, from + MOST_LINES).some(isSteps)) return [];
  let end = from + 1;
  const stops = (l: Line) => END.test(l.text) || isNoise(l) || words(l.text) > 14 || (l.level > 0 && l.level <= lines[from].level && !isPart(l.text));
  while (end < lines.length && end - from < MOST_LINES && !stops(lines[end])) end++;
  return [...lines.slice(0, steps), ...lines.slice(from, end), ...lines.slice(steps, from)];
}

/** "מצרכים: 2 ביצים, כוס סוכר" בשורה אחת הם כותרת ורשימה */
const withInline = (lines: Line[]): Line[] =>
  lines.flatMap((line) => {
    const inline = line.text.match(INLINE);
    return inline ? [{ ...line, text: inline[1], level: 7 }, { ...line, text: cleanLine(inline[2]), level: 0 }] : [line];
  });

export function recipeFromText(html: string): FoundRecipe | null {
  // רוב הדפים שמגיעים לכאן הם לא מתכון בכלל
  if (!/מצרכים|מרכיבים|רכיבים|חומרים|צריך|צריכים|מוצרים|הכנה|מכינים|ingredients|&#/i.test(html)) return null;
  const page = openPage(html);
  let before = 0;
  for (const options of [{ strict: true }, { strict: true, headings: true }, { strict: false }]) {
    const lines = withInline(pageLines(page, options));
    // אותן שורות בדיוק: כבר חיפשנו בהן
    if (lines.length === before) continue;
    before = lines.length;
    for (const arrange of [(l: Line[]) => l, withListHeading, withoutTabs, listBeforeSteps]) {
      const found = findIn(arrange(lines));
      if (found) return found;
    }
  }
  return null;
}

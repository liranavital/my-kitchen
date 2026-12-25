/**
 * דף שאין בו schema.org: בלוגים קטנים ואתרים ותיקים. מחפשים בטקסט את הכותרות "מצרכים" ו"אופן ההכנה",
 * ואת מה שביניהן ואחריהן קוראים כמו הודעה שהודבקה. מחמירים בכוונה: עדיף לבקש ממנה להעתיק מאשר למלא תפריט של אתר.
 */
import { quantityIn } from '../src/lib/paragraph';
import { cleanLine, parseRecipeText, type ParsedRecipeText } from '../src/lib/smartPaste';
import { tags, textLines } from './html';

/** תפריטים, כפתורים ומה שבצד. לא form: יש אתרים שכל הדף בתוכו */
const ASIDE = new Set(['nav', 'footer', 'aside', 'button', 'select', 'textarea', 'svg', 'iframe', 'noscript', 'template']);

const LIST_WORD = '(?:(?:רשימת )?ה?(?:מצרכים|מרכיבים|רכיבים|חומרים)|(?:אז )?מה (?:ש?צריך|צריכים))';
const STEPS_WORD = '(?:אופן ה?(?:הכנה|עשייה)|(?:הוראות|שלבי|דרך|תהליך) ה?הכנה|הוראות|ה?הכנה|(?:אז )?איך (?:מכינים|עושים)(?: את זה)?)';
/** "מצרכים", "מצרכים לבצק:", "רכיבים (ל-6 מנות)" */
const LIST = new RegExp(`^${LIST_WORD}(?:\\s*(?:\\((.{1,40})\\)|[-–:]?\\s*(ל.{1,40})|שצריך))?\\s*[-–:?]?$`);
const STEPS = new RegExp(`^${STEPS_WORD}(?:\\s*\\(.{1,40}\\))?\\s*[-–:?]?$`);
/** "הכנת הבצק:" פותחת את ההכנה, והיא גם שם של חלק בה */
const STEPS_OF = /^(?:אופן )?הכנת ה[א-ת ]{2,24}\s*[-–:]?$/;
/** "מצרכים: 2 ביצים, כוס סוכר" בשורה אחת. "הכנה: 20 דקות" הוא זמן */
const INLINE = new RegExp(`^(${LIST_WORD}|${STEPS_WORD})\\s*:\\s+(?!כ?-?\\d+\\s*(?:דק|שע)|(?:חצי |רבע )?שע)(.{8,})$`);
/** מכאן ואילך זה כבר לא המתכון */
const END =
  /^(?:\d*\s*תגובות|תגובה|ה?(?:שאר|שארת|שאירו|וסף|וסיפו|וספת)\s+תגובה|כתיבת תגובה|כתבו תגובה|לתגובות|(?:עוד |ה?)?מתכונים\s*(?:נוספים|קשורים|דומים|אחרונים|מומלצים|שאולי|שיעניינו)?.{0,30}$|אולי (?:יעניין|תאהבו|תרצו)|אהבתם|נהניתם|ו?ב?תי?אבון|שתפו|שתף|שיתוף|לשיתוף|הדפס|להדפסה|תגיות|תגים|קטגוריות|קטגוריה|נושאים|פורסם|כל הזכויות|©|הירשמו|הרשמה|ניוזלטר|עקבו|פוסטים|ה?פוסט ה?(?:קודם|בא)|לפוסט|כתבות|קראו? (?:עוד|גם)|על הכותבת?|אודות)/;
const NOISE = /^(?:פרסומת|מודעה|advertisement|צילומי?[:\s].*|קרדיט.*|תמונה[:\s].*|הדפסה|שמירה|למועדפים|לחצו כאן.*)$/i;
/** "זמן הכנה: 20 דקות", "6 מנות": כתוב בדרך כלל מעל המצרכים, ולפעמים השם בשורה אחת והמספר בבאה */
const DETAIL = /^(?:זמן .{2,20}|מספר מנות|מנות|כמות|מתאים ל|מספיק ל)/;
const PEOPLE = /^ל?-?\d+ (?:מנות|סועדים)/;
const MOST_LINES = 80;

/** סימן לסוף כותרת (h1 עד h6), ולתחילה ולסוף של טקסט מודגש. תווים שאין בדפים */
const [TITLE, BOLD, UNBOLD] = ['\u0001', '\u0002', '\u0003'];

interface Line {
  text: string;
  /** השורה כולה היא כותרת או מודגשת */
  title: boolean;
}

function visibleLines(html: string): Line[] {
  const open = new Map<string, number[]>();
  const cuts: { from: number; to: number; put: string }[] = [];
  for (const tag of tags(html.replace(/[\u0001-\u0003]/g, ' '))) {
    if (ASIDE.has(tag.name)) {
      const starts = open.get(tag.name) ?? open.set(tag.name, []).get(tag.name)!;
      if (!tag.closing) starts.push(tag.start);
      else if (starts.length > 0) cuts.push({ from: starts.pop()!, to: tag.end, put: '<br>' });
    } else if (/^h[1-6]$/.test(tag.name) && tag.closing) cuts.push({ from: tag.start, to: tag.end, put: `${TITLE}<br>` });
    else if (tag.name === 'b' || tag.name === 'strong') cuts.push({ from: tag.start, to: tag.end, put: tag.closing ? UNBOLD : BOLD });
  }
  let out = '';
  let at = 0;
  for (const { from, to, put } of cuts.sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (from < at) continue;
    out += html.slice(at, from) + put;
    at = to;
  }
  return textLines(out + html.slice(at)).flatMap((raw) => {
    const title = raw.includes(TITLE) || /^\u0002[^\u0002\u0003]+\u0003\s*[:–-]?$/.test(raw);
    const text = cleanLine(raw.replace(/[\u0001-\u0003]/g, ' '));
    if (!text || NOISE.test(text)) return [];
    const inline = text.match(INLINE);
    return inline ? [{ text: inline[1], title: true }, { text: inline[2], title: false }] : [{ text, title }];
  });
}

const words = (text: string) => text.split(' ').length;
const isList = (l: Line) => LIST.test(l.text);
const isSteps = (l: Line) => STEPS.test(l.text) || STEPS_OF.test(l.text);

/** כמה מצרכים עם כמות יש כאן. "2 ביצים, כוס סוכר" הם שניים */
const amounts = (lines: Line[]) => lines.flatMap(({ text }) => text.split(/,\s+/)).filter((t) => words(t) <= 10 && quantityIn(t) !== null).length;

/** אחרי ההכנה הדף ממשיך לקישורים ולתפריטים: רצף של שורות קצרות בלי נקודה בסוף */
const isLink = ({ text }: Line) => words(text) <= 5 && !/[.:!]$/.test(text);
function stepsEnd(lines: Line[], from: number): number {
  const most = Math.min(lines.length, from + MOST_LINES);
  for (let i = from; i < most; i++) {
    if (END.test(lines[i].text) || isList(lines[i])) return i;
    if (i > from && lines.length > i + 3 && lines.slice(i, i + 4).every(isLink)) return i;
  }
  return most;
}

/** "למילוי" בכותרת או בהדגשה הוא שם של חלק, גם בלי נקודתיים */
const withColon = ({ text, title }: Line): string => (title && words(text) <= 5 && quantityIn(text) === null ? `${text.replace(/[\s:–-]+$/, '')}:` : text);

/** "מצרכים לבצק" הוא שם של חלק. "מצרכים (ל-6 מנות)" ו"מצרכים לתבנית 24" הם פרט: כמה מנות, או הערה */
function listHeading(text: string): { above: string; heading: string; note: string } {
  const [, inside, forWhat = ''] = text.match(LIST) ?? [];
  const more = (inside ?? forWhat).replace(/[\s:–-]+$/, '');
  if (!inside && !/\d/.test(more)) return { above: '', heading: text, note: '' };
  return /מנות|סועדים/.test(more) ? { above: more, heading: 'מצרכים:', note: '' } : { above: '', heading: 'מצרכים:', note: more };
}

function detailsAbove(lines: Line[]): string[] {
  return lines.flatMap(({ text }, i) => {
    if (PEOPLE.test(text)) return [text];
    if (!DETAIL.test(text) || text.length > 60) return [];
    if (/\d|שע/.test(text)) return [text];
    const next = lines[i + 1]?.text ?? '';
    return /^(?:כ?-?\d|שע|חצי|רבע)/.test(next) && next.length < 25 ? [`${text}: ${next}`] : [];
  });
}

export function recipeFromText(html: string): ParsedRecipeText | null {
  const lines = visibleLines(html);
  for (let i = 0; i < lines.length; i++) {
    if (!isList(lines[i])) continue;
    const at = lines.findIndex((l, j) => j > i && isSteps(l));
    if (at === -1) return null;
    const list = lines.slice(i + 1, at);
    // תוכן עניינים, או פסקה שמספרת על המצרכים: לא רשימה
    if (list.length > MOST_LINES || amounts(list) < 2) continue;
    const end = stepsEnd(lines, at + 1);
    if (end === at + 1) continue;
    const part = STEPS_OF.test(lines[at].text) ? [withColon({ ...lines[at], title: true })] : [];
    const { above, heading, note } = listHeading(lines[i].text);
    const text = [
      'מתכון',
      ...detailsAbove(lines.slice(Math.max(0, i - 14), i)),
      above,
      heading,
      ...list.map((l) => (isList(l) ? listHeading(l.text).heading : withColon(l))),
      'אופן ההכנה:',
      ...part,
      ...lines.slice(at + 1, end).map(withColon),
      note && `הערה: ${note}`,
    ];
    const found = parseRecipeText(text.filter(Boolean).join('\n'));
    if (found.ingredients.length >= 2 && found.steps.length > 0) return found;
  }
  return null;
}

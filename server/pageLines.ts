/**
 * שורות הטקסט של דף, יחד עם מה שהמבנה שלו אומר עליהן: מה כותרת, מה רק קישור, ומה עמד באותה שורה של טבלה.
 * עוברים על התגיות פעם אחת, כך שגם דף ענק או שבור לא תוקע את השרת.
 */
import { hasVerb, isAmount, isUnit, quantityIn, VERB_START } from '../src/lib/paragraph';
import { cleanLine } from '../src/lib/smartPaste';
import { isLabel } from './details';
import { attr, decodeEntities, tags, textLines, tidySpaces, withPlainFractions, type Tag } from './html';

export interface Line {
  text: string;
  /** 1 עד 6: כותרת של ממש. 7: שורה שכולה מודגשת. 0: טקסט רגיל */
  level: number;
  /** השורה כולה היא קישור לדף אחר */
  link: boolean;
  /** היה לפניה מספר: "1.", "שלב 2" */
  numbered: boolean;
}

interface PageOptions {
  /** לחתוך גם תפריטים, תגובות, טפסים ופרסומות, לפי השם שלהם */
  strict: boolean;
  /** לשים כותרת מעל אזור שרק השם שלו בקוד אומר מה יש בו (לשוניות) */
  headings?: boolean;
}

/** אף פעם לא טקסט של הדף */
const HIDDEN = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'select', 'textarea', 'head', 'title', 'object', 'video', 'audio', 'figcaption']);
/** תפריטים ומה שבצד. לא form: יש אתרים שכל הדף בתוכו */
const ASIDE = /^(?:nav|footer|aside|amp-(?:ad|sidebar|embed|consent|social-share|sticky-ad|auto-ads|user-notification))$/;
const JUNK =
  /(?:^|\s)(?:comments?|comments?-(?:area|list|section|wrapper|form)|comment-?respond|respond|disqus_thread|(?:primary-|main-)?sidebar(?:-\w+)?|widget-area|(?:yarpp-)?related(?:-?(?:posts?|recipes?|articles?|items?))?|jp-relatedposts|[\w-]*newsletter[\w-]*|mc4wp[\w-]*|subscribe[\w-]*|share|sharing|sharedaddy|(?:post-?)?share-?(?:buttons?|bar|box|links?)|social(?:-?(?:share|icons|links|buttons|bar))?|breadcrumbs?|cookies?-[\w-]+|popup|modal|ads?|ads?-[\w-]+|advert[\w-]*|taboola[\w-]*|outbrain[\w-]*|post-(?:tags|labels|meta|footer|navigation)|tag-?(?:s|links|cloud)|author-(?:box|bio)|(?:site|page)-(?:header|footer)|(?:main-|sub-)?menu|navbar|footer|sr-only|screen-reader-text|visually-hidden|rating|star-rating|[\w-]*adjustable-servings[\w-]*)(?=\s|$)/i;
/** כך אתר אומר לגוגל "זה לא חלק מהכתבה": פרסומות ותיבות של כתבות אחרות */
const NO_SNIPPET = /(?:^|\s)data-nosnippet(?=[\s=/]|$)/i;
/** אלה עוטפים את הדף כולו, ושם לא קובע לגביהם כלום */
const WRAPPERS = new Set(['html', 'body', 'main', 'article', 'form']);
const HEAD_CLASS = /(?:^|[\s_-])(?:head(?:er|ing|line)?|title|group-?name|label)(?=\s|$)|[a-z](?:Head(?:er|ing)?|Title)(?=\s|$)/;
const BOLD = new Set(['b', 'strong', 'u', 'dt', 'summary', 'legend']);
const BOLD_STYLE = /font-weight\s*:\s*(?:bold|[6-9]00)|text-decoration\s*:\s*underline/i;
const BLOCK =
  /^(?:p|div|li|ul|ol|br|hr|h[1-6]|table|thead|tbody|tfoot|tr|td|th|caption|section|article|main|header|footer|aside|nav|form|fieldset|legend|blockquote|center|pre|dl|dt|dd|details|summary|figure|figcaption|address|amp-[\w-]+)$/;
const EMPTY = /^(?:br|hr|img|input|meta|link|wbr|source|col)$/;
const DEEPEST = 400;
/** הרבה מעל כל דף אמיתי, גם עם מאות תגובות. בדף של חצי מגה יש בערך 15,000 תגיות */
const MOST_LINES = 6000;
const MOST_TAGS = 60_000;
/** טקסט אחד בין שתי תגיות. גם מתכון שלם בפסקה אחת קצר מזה פי עשרה */
const LONGEST_TEXT = 30_000;

const LIST_AREA = /(?:^|[\s_-])ingredients?(?:[_-]?(?:list|wrap(?:per)?|container|section|box|content|tab|pane|panel|area|items))?(?=\s|$)/i;
const STEPS_AREA = /(?:^|[\s_-])(?:instructions?|directions?|preparations?|method|steps)(?:[_-]?(?:list|wrap(?:per)?|container|section|box|content|tab|pane|panel|area|items))?(?=\s|$)/i;

/** "א. משרים את השעועית", "שלב 1 מתוך 3" */
const LETTER = /^(?:[א-י]['׳]?[.)]\s+|שלב\s*\d+\s*(?:מתוך|\/)\s*\d+\s*[:.–-]?\s*)/;
const NUMBERED = /^(?:\d{1,2}\s*[.)](?!\d)|שלב\s*\d|\d\uFE0F?\u20E3|[א-י]['׳]?[.)]\s)/;

interface RawLine extends Line {
  /** השורה בטבלה, הפריט ברשימה או ה-div שמכיל כמה חלקים, והחלק עצמו */
  row: number;
  cell: number;
  /** tr ו-li הם תמיד שורה אחת. div רק אם ברור שיש בו כמות ושם */
  sure: boolean;
}

/** הדף אחרי שקראו את התגיות שלו פעם אחת, כדי שכל קריאה נוספת של השורות תהיה זולה */
interface Page {
  html: string;
  all: Tag[];
  closeOf: Map<number, number>;
}

export function openPage(source: string): Page {
  const html = withPlainFractions(source);
  const all: Tag[] = [];
  for (const tag of tags(html)) if (all.push(tag) >= MOST_TAGS) break;
  // מה שאחרי התגית האחרונה שקראנו לא שייך לשורה שלה
  return { html: all.length < MOST_TAGS ? html : html.slice(0, all.at(-1)!.end), all, closeOf: pairs(all) };
}

/** איפה נסגרת כל תגית. תגית שלא נסגרה לא מופיעה, ולכן היא לא "בולעת" את שאר הדף */
function pairs(all: Tag[]): Map<number, number> {
  const open = new Map<string, number[]>();
  const closeOf = new Map<number, number>();
  all.forEach((tag, i) => {
    const waiting = open.get(tag.name) ?? open.set(tag.name, []).get(tag.name)!;
    if (!tag.closing) waiting.push(i);
    else if (waiting.length > 0) closeOf.set(waiting.pop()!, i);
  });
  return closeOf;
}

/** "1/2 1 כפות": מי שהקליד מימין לשמאל ראה 1½, והשבר נשמר לפני המספר */
const FRACTION_FIRST = /(?<![\d/.,–-])(\d\/\d|[½¼¾⅓⅔⅛]) (\d{1,2})(?=$| (?:כוס|כף|כפ|מיכל|חביל|קופס|ק"ג|קילו|ליטר))/;
/** גרשיים מסולסלים ב-מ"ל, או כאלה שהאתר איבד ("1 קג"), וסוגריים כפולים שהתוספים מייצרים מהערה שכבר הייתה בסוגריים */
export const cleanText = (line: string): string =>
  cleanLine(line)
    .replace(/(?<=[א-ת])[”״“](?=[א-ת])/g, '"')
    .replace(/\(\(([^()]*)\)\)/g, '($1)')
    .replace(FRACTION_FIRST, '$2 $1')
    .replace(/(?<=\d )קג(?![א-ת])/, 'ק"ג');

/** קטע שהוקלד עם ירידות שורה, בלי אף תגית */
const isTyped = (text: string) => {
  if (!text.includes('\n') || text.length > 20_000) return false;
  const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const listed = rows.filter((l) => /^[\d½¼¾•*-]/.test(l)).length;
  // "להגשה:" ומתחתיו שני מצרכים בלבד
  return listed >= 3 || (listed > 0 && rows.length > 1 && /^[^\d:]{2,25}:$/.test(rows[0]) && rows.every((l) => l.length < 60));
};

function read({ html, all, closeOf }: Page, { strict, headings }: PageOptions): RawLine[] {
  const lines: RawLine[] = [];
  const stack: { name: string; id: number }[] = [];
  const until = { head: 0, level: 0, bold: 0, link: 0, typed: 0 };
  let current: (RawLine & { parts: string[]; bold: boolean }) | null = null;

  const place = () => {
    const leaf = stack.at(-1)?.id ?? -1;
    for (let i = stack.length - 1; i >= Math.max(0, stack.length - 8); i--) {
      const { name, id } = stack[i];
      if (name === 'tr' || name === 'li') return { row: id, cell: stack[i + 1]?.id ?? id, sure: true };
    }
    return { row: stack.at(-2)?.id ?? -1, cell: leaf, sure: false };
  };
  const flush = () => {
    if (!current) return;
    const { parts, bold, ...line } = current;
    current = null;
    const raw = tidySpaces(inOrder(parts));
    const text = cleanText(raw.replace(LETTER, ''));
    if (text) lines.push({ ...line, text, level: line.level || (bold ? 7 : 0), numbered: NUMBERED.test(raw) });
  };
  const add = (text: string, at: number) => {
    if (!text.trim() && !current) return;
    current ??= { text: '', parts: [''], level: at < until.head ? until.level : 0, link: true, bold: true, numbered: false, ...place() };
    current.parts[current.parts.length - 1] += text;
    if (!/[^\s:.–-]/.test(text)) return;
    current.bold &&= at < until.bold;
    current.link &&= at < until.link;
  };
  /** תגית בתוך השורה: אולי מתחיל כאן תא נפרד, "קמח" ואז "2 כוסות" */
  const cut = () => {
    if (current?.parts.at(-1)) current.parts.push('');
  };
  const addText = (from: number, to: number) => {
    let text = html.slice(from, Math.min(to, from + LONGEST_TEXT));
    if (!text) return;
    if (text.includes('&')) text = decodeEntities(text);
    const typed = from < until.typed || isTyped(text);
    // "<" בתוך טקסט: הערה, או תגיות שקודדו פעמיים
    if (!text.includes('<') && !typed) return add(text, from);
    const rows = text.includes('<') ? textLines(text) : text.split('\n');
    rows.forEach((row, i) => {
      if (i > 0) flush();
      add(row, from);
    });
  };
  const heading = (text: string) => lines.push({ text, level: 7, link: false, numbered: false, row: -1, cell: -1, sure: false });
  const named = headings ? linkedHeadings(all, closeOf, html) : null;

  let at = 0;
  for (let i = 0; i < all.length && lines.length < MOST_LINES; i++) {
    const tag = all[i];
    addText(at, tag.start);
    at = tag.end;
    if (BLOCK.test(tag.name)) flush();
    else cut();
    if (tag.closing) {
      if (!BLOCK.test(tag.name)) continue;
      for (let j = stack.length - 1; j >= Math.max(0, stack.length - 30); j--) if (stack[j].name === tag.name) {
        stack.length = j;
        break;
      }
      continue;
    }
    const close = closeOf.get(i);
    const names = /(?:class|id)\s*=/i.test(tag.attrs) ? `${attr(tag.attrs, 'class') ?? ''} ${attr(tag.attrs, 'id') ?? ''}` : '';
    if (close !== undefined && (HIDDEN.has(tag.name) || (tag.name === 'button' && !headings) || (strict && !WRAPPERS.has(tag.name) && (ASIDE.test(tag.name) || (names && JUNK.test(names)) || NO_SNIPPET.test(tag.attrs))))) {
      if (tag.name !== 'span') flush();
      i = close;
      at = all[close].end;
      continue;
    }
    const end = close === undefined ? 0 : all[close].start;
    const style = tag.attrs.includes('style') ? (attr(tag.attrs, 'style') ?? '') : '';
    if (/^h[1-6]$/.test(tag.name)) [until.head, until.level] = [Math.max(until.head, end), Number(tag.name[1])];
    if (BOLD.has(tag.name) || BOLD_STYLE.test(style) || (names && end - tag.end < 300 && HEAD_CLASS.test(names))) until.bold = Math.max(until.bold, end);
    if (tag.name === 'pre' || /white-space\s*:\s*pre/i.test(style)) until.typed = Math.max(until.typed, end);
    if (tag.name === 'a' && !/^\s*#/.test(attr(tag.attrs, 'href') ?? '#')) until.link = Math.max(until.link, end);
    if (named && names) {
      const byLink = named.get(attr(tag.attrs, 'id') ?? '');
      if (byLink) heading(byLink);
      else if (tag.name !== 'li' && tag.name !== 'a' && LIST_AREA.test(names)) heading('מצרכים');
      else if (tag.name !== 'li' && tag.name !== 'a' && STEPS_AREA.test(names)) heading('אופן ההכנה');
    }
    if (BLOCK.test(tag.name) && !EMPTY.test(tag.name) && stack.length < DEEPEST) stack.push({ name: tag.name, id: i });
  }
  if (lines.length < MOST_LINES) addText(at, html.length);
  flush();
  return lines;
}

/** <a href="#tab-1">מצרכים</a>: מה שכתוב על הלשונית הוא הכותרת של מה שבתוכה */
function linkedHeadings(all: Tag[], closeOf: Map<number, number>, html: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [i, close] of closeOf) {
    const { name, attrs, end } = all[i];
    if ((name !== 'a' && name !== 'button' && name !== 'li') || all[close].start - end > 200) continue;
    const target = (attr(attrs, 'href')?.match(/^#(.+)/)?.[1] ?? attr(attrs, 'aria-controls') ?? attr(attrs, 'data-tab') ?? attr(attrs, 'data-target') ?? '').replace(/^#/, '');
    if (target && found.size < 100 && !found.has(target)) found.set(target, textLines(html.slice(end, all[close].start)).join(' '));
  }
  return found;
}

/* ---------- כמות ושם שנכתבו בנפרד ---------- */

const NUMBER = /^[\d\s½¼¾⅓⅔⅛.,/–-]+$/;
const PINCH = /^(?:קורט|קמצוץ|מעט|קצת)$/;
/** "2", "2 כוסות", "כוסות", "קורט": כמות בלי שם */
const isBareAmount = (text: string) => text.length < 25 && (NUMBER.test(text) || PINCH.test(text) || text.split(' ').every(isAmount));
const hasNumber = (text: string) => NUMBER.test(text) || PINCH.test(text) || text.split(' ').some((w) => isAmount(w) && !isUnit(w));
const VAGUE = /^(?:לפי ה?(?:טעם|צורך)|קצת|מעט|קורט|לקישוט|לטיגון|להגשה)$/;

/** "ביצים", "4", "טרופות" הם "4 ביצים טרופות". כמות שנייה היא אותה כמות במידה אחרת, והיא בסוגריים */
function joinCells(all: string[]): string {
  // "₪12.90" ליד המצרך, באתרים של רשתות מזון
  const cells = all.filter((c) => !/₪|ש"ח/.test(c));
  if (cells.some(isLabel)) return cells.join(' ');
  const at = cells.findIndex((c) => isBareAmount(c) && hasNumber(c));
  if (at < 0) return cells.join(' ');
  const end = at + 1 < cells.length && isBareAmount(cells[at + 1]) && !hasNumber(cells[at + 1]) ? at + 2 : at + 1;
  const amount = cells.slice(at, end).join(' ');
  const rest = [...cells.slice(0, at), ...cells.slice(end)];
  if (at > 0 && quantityIn(cells[0]) !== null) return `${cells[0]} (${amount})`;
  return [amount, ...rest.filter((c) => !isBareAmount(c)), ...rest.filter(isBareAmount).map((c) => `(${c})`)].join(' ');
}

/** <span>קמח</span><span>2 כוסות</span>: חלקים של אותה שורה, ולפעמים בלי אפילו רווח ביניהם */
function inOrder(parts: string[]): string {
  const text = parts.join('');
  const cells = parts.map((p) => p.replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean);
  if (cells.length < 2 || cells.length > MOST_CELLS || text.length > 120) return text;
  const at = cells.findIndex((c) => isBareAmount(c) && hasNumber(c));
  // "מוסיפים <b>2 כוסות</b> קמח" הוא משפט
  if (at < 0 || cells.some((c) => /[,.:;!?]$/.test(c)) || hasVerb(cells.join(' '))) return text;
  return at === 0 || quantityIn(cells.slice(0, at).join(' ')) === null ? joinCells(cells) : text;
}

const MOST_CELLS = 6;
const MOST_WORDS = 14;

/** שורה אחת שנחתכה לתאים ("קמח" ולידו "2 כוסות"), ולא כמה שורות שרק עומדות יחד */
function isSplit(row: RawLine[]): boolean {
  const texts = row.map((l) => l.text);
  const cells = new Set(row.map((l) => l.cell)).size;
  if (row.length < 2 || row.length > MOST_CELLS || cells !== row.length) return false;
  if (row.some((l) => l.level > 0 && l.level < 7)) return false;
  if (texts.join(' ').split(' ').length > MOST_WORDS || texts.some((t) => /[.:?]$/.test(t))) return false;
  // "1" ולידו "קוצצים את הבצל": זה המספר של השלב, ולא כמות
  if (texts.some((t) => VERB_START.test(t)) && texts.some((t) => NUMBER.test(t))) return false;
  return row[0].sure || texts.some((t) => isBareAmount(t) || VAGUE.test(t)) || isPair(texts);
}

function joinRows(lines: RawLine[]): Line[] {
  const out: Line[] = [];
  for (let i = 0; i < lines.length; ) {
    let end = i + 1;
    while (end < lines.length && lines[end].row === lines[i].row && lines[i].row !== -1) end++;
    const row = lines.slice(i, end);
    if (isSplit(row)) out.push({ text: joinCells(row.map((l) => l.text)), level: 0, link: false, numbered: false });
    else for (const { text, level, link, numbered } of row) out.push({ text, level, link, numbered });
    i = end;
  }
  return out;
}

/** "15 דק׳" מעל "זמן עבודה" */
const isPair = (texts: string[]) => texts.length === 2 && texts.some((t) => /^\d+\s*(?:דק|שע)|^(?:שעה|שעתיים|חצי שעה)/.test(t)) && texts.some((t) => /^זמן |^(?:הכנה|בישול|אפייה|סה"כ)/.test(t));

export const pageLines = (page: Page, options: PageOptions): Line[] => joinRows(read(page, options));

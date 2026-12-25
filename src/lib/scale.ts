/**
 * חישוב כמויות לפי מספר המנות: מוצאים את הכמויות שבשורת המצרך, מכפילים וכותבים במידות של מטבח.
 * העיקרון: בפקטור 1 השורה חוזרת בדיוק כפי שנכתבה, וכמות שלא בטוחים בה לא משנים.
 */
import { readAndFraction, readNumber } from './hebrewNumber';
import { inKitchen, roughly, type Measured } from './measure';
import { areAdjectives, inflect, isBareName, isSingle, meansOne, plain, ratio, readUnit, unitOf, type Kind, type UnitRead } from './units';

/* ---------- קריאה ---------- */

interface Amount {
  /** המקום בשורה שהכמות (עם היחידה שלה) תופסת */
  start: number;
  end: number;
  /** סוף המספר עצמו. ב"כוס וחצי" המספר והיחידה מעורבבים, וזה כמו end */
  numberEnd: number;
  /** "כ-", "~", "בערך " */
  prefix: string;
  qty: number;
  /** סוף טווח, למשל 3-4 */
  max: number | null;
  /** "3 עד 4" נשאר "עד" */
  to: '-' | ' עד ';
  unit: UnitRead | null;
  unitAt: number;
  /** תואר שנכתב בין השם למספר: "בצל גדול אחד" */
  between: string;
  /** נכתב מספר, ולא רק "כוס סוכר" */
  explicit: boolean;
}

const isPack = (u: UnitRead | null | undefined) => u?.unit.kind === 'pack' || u?.unit.kind === 'piece';
/** "ביצה", "בצל קצוץ": אחד, למרות שלא נכתבה שום כמות */
const isImplied = (a: Pick<Amount, 'explicit' | 'unit'>) => !a.explicit && a.unit?.unit.kind === 'count';

const APPROX = /^(?:(?:בערך|לערך|כמעט|עד)\s+|(?:(?:קצת|מעט)\s+)?(?:יותר|פחות)\s+מ-?|כ-\s*|כ\s+(?=\d)|~\s*)/;
const NOT_AMOUNT = /^\s*(?:%|אחוז|מעלות|דק(?:ות|ה)|שעות|ס"מ|סמ(?![א-ת])|מ"מ)/;

function readMeasure(s: string, start: number): Omit<Amount, 'prefix' | 'max' | 'to'> | null {
  const number = readNumber(s.slice(start));
  const afterNumber = start + (number?.length ?? 0);
  if (number && NOT_AMOUNT.test(s.slice(afterNumber))) return null;
  const gap = number ? s.slice(afterNumber).match(/^\s*/)![0].length : 0;
  const unit = readUnit(s.slice(afterNumber + gap));
  if (!unit) return number && { start, end: afterNumber, numberEnd: afterNumber, qty: number.value, unit, unitAt: 0, between: '', explicit: true };

  const unitAt = afterNumber + gap;
  let end = unitAt + unit.form.length;
  let numberEnd = number ? afterNumber : end;
  let qty = number?.value ?? 1;
  let between = '';
  let explicit = !!number;
  if (!number) {
    // "כף אחת", "בצל אחד", "עגבנייה גדולה אחת"
    const one = s.slice(end).match(/^((?:\s+[א-ת]+){0,2})\s+(?:אחד|אחת)(?![א-ת])/);
    if (one && !/(^|\s)(?:או|של|כל|ו\S+)(\s|$)/.test(one[1])) {
      between = one[1];
      end += one[0].length;
      explicit = true;
    }
  }
  // "2 כוסות וחצי", "כוס ורבע". ב"2 כוסות וחצי כפית" החצי שייך לכפית
  const more = Number.isInteger(qty) ? readAndFraction(s.slice(end)) : null;
  const next = more && readUnit(s.slice(end + more.length).trimStart());
  if (more && (!next || next.unit.kind === unit.unit.kind || next.unit.kind === 'count')) {
    qty += more.value;
    end += more.length;
    if (next && next.unit.kind !== 'count') end += s.slice(end).match(/^\s*/)![0].length + next.form.length; // "כוס ורבע כוס"
    explicit = true;
    numberEnd = end;
  }
  if (!number) numberEnd = end;
  if (!explicit && !meansOne(unit) && !isSingle(unit, s.slice(end))) return null;
  // "1,250 ק"ג" הוא קילו ורבע
  if ((unit.unit.kind === 'kilo' || unit.unit.kind === 'liter') && qty >= 1000 && s.slice(start, afterNumber).includes(',')) qty /= 1000;
  return { start, end, numberEnd, qty, unit, unitAt, between, explicit };
}

/** "2 כוסות ו-2 כפות", "כוס ועוד כף": שתי מידות של אותה כמות */
function readCompound(s: string, start: number): ReturnType<typeof readMeasure> {
  const first = readMeasure(s, start);
  const plus = first?.unit && s.slice(first.end).match(/^\s*(?:\+|ועוד(?=\s)|פלוס(?=\s)|ו-?)\s*/);
  const extra = plus && readMeasure(s, first.end + plus[0].length);
  const part = extra?.unit && ratio(extra.unit.unit.kind, first!.unit!.unit.kind);
  return part && part < 1 ? { ...first!, qty: first!.qty + extra.qty * part, end: extra.end, numberEnd: extra.end } : first;
}

function readAmount(s: string, at: number): Amount | null {
  let prefix = s.slice(at).match(APPROX)?.[0] ?? '';
  let first = readCompound(s, at + prefix.length);
  // "כחצי כוס", "כשתי כוסות", "ככוס"
  if (!first && !prefix && s[at] === 'כ') {
    first = readCompound(s, at + 1);
    prefix = 'כ';
  }
  if (!first || (prefix && isImplied(first))) return null;
  const amount: Amount = { ...first, start: at, prefix, max: null, to: '-' };

  // "בצל - 2" הוא שניים, ולא "בצל אחד עד שניים"
  const range = s.slice(first.end).match(isImplied(first) ? /^\s*(?:-(?!\s*\d)|עד(?=\s)|או(?=\s))\s*/ : /^\s*(?:-|עד(?=\s)|או(?=\s))\s*/);
  const top = range && readCompound(s, first.end + range[0].length);
  if (top) {
    const ends = /^\s*(?:$|[,(])/.test(s.slice(top.end)); // "ביצה או שתיים", אבל לא "2 בצלים או 3 שאלוטים"
    const sameUnit = !first.unit || (top.unit && ratio(top.unit.unit.kind, first.unit.unit.kind)) || (!top.unit && (!/או/.test(range[0]) || first.unit.unit.kind !== 'count' || ends));
    const max = first.unit && top.unit ? top.qty * (ratio(top.unit.unit.kind, first.unit.unit.kind) ?? 0) : top.qty;
    if (sameUnit && max > first.qty && (first.unit || top.explicit)) {
      const simple = !first.unit && top.numberEnd < top.end;
      const to = /עד/.test(range[0]) ? ' עד ' : '-';
      return { ...amount, max, to, explicit: true, unit: first.unit ?? top.unit, unitAt: first.unit ? first.unitAt : top.unitAt, end: top.end, numberEnd: simple ? top.numberEnd : top.end };
    }
  }
  // "שניים שלושה בצלים"
  if (!first.unit && /^[א-ת]/.test(s.slice(first.start))) {
    const next = s.slice(first.end).match(/^\s+(?=[א-ת])/) && readMeasure(s, first.end + 1);
    if (next && next.explicit && next.qty === first.qty + 1) return { ...amount, max: next.qty, unit: next.unit, unitAt: next.unitAt, end: next.end, numberEnd: next.numberEnd };
  }
  return amount;
}

/** תבליט, אימוג'י או מספור לפני הכמות: "🥚 2 ביצים" */
const LEAD = /^[\s•·*▪●◦☐✓\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200d-]*(?:\d{1,2}[.)]\s+)?/u;
/** מצרך לא מוכר שנכתב עם "אחד" או "וחצי": "אבוקדו אחד", "מנגו וחצי" */
const UNKNOWN_ONE = /^([א-ת"']+)(?:\s+(?:אחד|אחת)(?![א-ת])|\s+(?=ו-?(?:חצי|רבע)(?![א-ת])))/;

function leadingAmount(s: string): Amount | null {
  const at = s.match(LEAD)![0].length;
  const amount = readAmount(s, at);
  if (amount) return amount;
  const m = s.slice(at).match(UNKNOWN_ONE);
  if (!m) return null;
  const fraction = readAndFraction(s.slice(at + m[1].length));
  const end = at + m[1].length + (fraction?.length ?? m[0].length - m[1].length);
  if (fraction && readUnit(s.slice(end).trimStart())) return null; // "מלח וחצי כפית פלפל"
  const word = { kind: 'count' as const, one: m[1], many: m[1], oneOf: m[1], manyOf: m[1] };
  return { start: at, end, numberEnd: end, prefix: '', qty: 1 + (fraction?.value ?? 0), max: null, to: '-', unit: { unit: word, form: m[1] }, unitAt: at, between: '', explicit: true };
}

/** יותר מזה הם כבר גרמים שלא נכתבו: "עוף 500" */
const MOST_COUNTED = 50;
/** אחרי הכמות נשאר לכל היותר תיאור: "ביצים 3, טרופות", "בצל 2 (גדולים)" */
const isLast = (after: string) => /^\s*$/.test(after.split(/[,(+]/)[0]) || areAdjectives(after.split(/[,(+]/)[0]);

/** "קמח - 2 כוסות", "סוכר: 3 כפות", "ביצים 3", "שמן חצי כוס". named: השורה פותחת במצרך שסופרים, והכמות חייבת לבוא מיד אחרי השם */
function trailingAmount(s: string, named: boolean): Amount | null {
  for (const m of s.matchAll(/(?<=[א-ת"'])\s*([-:,])?\s+|(?<=[א-ת"'])[-:]/g)) {
    const before = s.slice(0, m.index).replace(LEAD, '');
    if (/[\d(+]|(?:^|\s)(?:של|מידה|מספר|מס'|סוג|גודל|בגודל|קוטר|בקוטר|תבנית|או)(?:\s|$)/.test(before)) return null;
    if (named && (m[1] === ',' || !isBareName(before))) return null;
    const amount = readAmount(s, m.index + m[0].length);
    if (!amount) continue;
    const last = isLast(s.slice(amount.end));
    if (amount.unit && amount.unit.unit.kind !== 'count' && (amount.explicit || last)) return amount;
    if (amount.explicit && last && (m[1] || (amount.qty <= MOST_COUNTED && readUnit(before)?.unit.kind === 'count'))) return amount;
  }
  return null;
}

/** "כוסות קמח 2", "שיני שום 3", "שן שום 1": היחידה בהתחלה והמספר בסוף. ב"כוס שמנת 38" המספר הוא לא כמות, כי הכוס היא כבר אחת */
function splitAmount(s: string): Amount | null {
  const start = s.match(LEAD)![0].length;
  const unit = readUnit(s.slice(start));
  const m = unit && unit.unit.kind !== 'count' && s.slice(start + unit.form.length).match(/^((?:\s+[א-ת"']+){1,3})[\s:-]+(?=\d)/);
  if (!m) return null;
  const amount = readAmount(s, start + unit.form.length + m[0].length);
  if (!amount || amount.unit || s.slice(amount.end).trim() || (meansOne(unit) && amount.qty !== 1)) return null;
  if (isPack(unit) && amount.qty > MOST_COUNTED) return null;
  return { ...amount, start, unit, unitAt: start, between: m[1] };
}

const SPOON_LOOK = /^\s*(?:$|[,(]|גדוש|ישר|שטוח|מחוק|מלא|רגיל|גדול|קטנ|מידה|מדידה|בגודל|פחות)/;

/** כמויות נוספות בשורה: "או 30 גרם חמאה", "+ חלמון אחד", "(200 גרם)". מחזיר רק את מה שבאמת גדל עם המנות */
function moreAmounts(s: string, from: number, main: Amount | null): Amount[] {
  const found: Amount[] = [];
  // "2 קופסאות (160 גרם)" הוא המשקל של כל קופסה. "חצי חבילה (100 גרם)" ו"כוס (200 גרם)" הם הכמות עצמה
  const perItem = !!main && isPack(main.unit) && Number.isInteger(main.qty);
  const partOf = /^\s*(?:מיץ|גריד|קליפ)/.test(s);
  const links = /\+\s*|(?<=^|[\s(])(?:או|ועוד|פלוס|=|עד)\s+|(?<=^|[\s(])ו-?|(?<=\s)(?:של\s+|מ-?)|[,(]\s*/g;
  links.lastIndex = from;
  for (let m = links.exec(s); m; m = links.exec(s)) {
    const at = m.index + m[0].length;
    const link = m[0].trim();
    const amount = readAmount(s, at);
    if (!amount) continue;
    const measured = !!amount.unit && amount.unit.unit.kind !== 'count';
    const describes = link === '(' || link === '=' || link === ',';
    if (describes && (perItem || /כל(?![א-ת])/.test(s.slice(at).split(/[),]/)[0]))) continue;
    // "כפית מלח" אחרי פסיק היא מידה, גם בלי מספר. "כף גדושה" ו"ביצה קשה" הן תיאור של מה שלפניהן
    if (link === ',' && !(amount.unit && (amount.explicit || (measured && !SPOON_LOOK.test(s.slice(amount.end)))))) continue;
    if (isImplied(amount) && !(main && /^(?:\+|או|ועוד|פלוס)$/.test(link))) continue;
    if (/^(?:של|מ-?)$/.test(link) && !(partOf && amount.explicit)) continue;
    if (/^ו-?$/.test(link) && !measured && !/^\d/.test(s.slice(at)) && !(amount.unit && amount.explicit)) continue;
    found.push(amount);
    links.lastIndex = amount.end;
  }
  return found;
}

/** שורת מצרך היא קצרה. פסקה שלמה שהודבקה בשדה היא לא מצרך, והפענוח שלה היה תוקע את המסך */
const LONGEST_LINE = 300;

function findAmounts(line: string): { main: Amount | null; more: Amount[] } {
  if (line.length > LONGEST_LINE) return { main: null, more: [] };
  const s = plain(line);
  const as = (a: Amount): Amount => (a.unit ? { ...a, unit: { ...a.unit, typed: line.slice(a.unitAt, a.unitAt + a.unit.form.length) } } : a);
  const first = splitAmount(s) ?? leadingAmount(s);
  // ב"בצל 2" הבצל הוא לא "אחד": קודם מחפשים מספר שבא אחריו
  const main = first && !isImplied(first) ? first : (trailingAmount(s, !!first) ?? first);
  if (!main) return { main, more: moreAmounts(s, 0, null).map(as) };
  const more = moreAmounts(s, main.end, main).map(as);
  // "מלח, פלפל, כפית פפריקה": הכמות גדלה, אבל היא לא של המצרך הראשון
  const ofAnother = main.start > 0 && /,.*,/.test(s.slice(0, main.start)) && /^\s*[א-ת]/.test(s.slice(main.end));
  return ofAnother ? { main: null, more: [as(main), ...more] } : { main: as(main), more };
}

interface ParsedIngredient {
  /** הטקסט המקורי */
  original: string;
  /** שורת כותרת (למשל "לבצק:") – לא מחושבת */
  isHeader: boolean;
  /** "כ-" או "~" שהופיע לפני הכמות */
  prefix: string;
  qty: number | null;
  /** סוף טווח, למשל 3-4 */
  qtyMax: number | null;
  /** היחידה כמו שנכתבה, או '' כשסופרים את המצרך עצמו */
  unit: string;
  kind: Kind | null;
  /** "ביצה", "בצל קצוץ": לא נכתבה כמות, אבל ברור שזה אחד */
  single: boolean;
  /** שאר השורה בלי הכמות (כולל היחידה) */
  rest: string;
}

export function isHeaderLine(line: string): boolean {
  const t = line.trim();
  return t.length > 0 && t.length <= 40 && /[:：]$/.test(t);
}

export function parseIngredient(line: string): ParsedIngredient {
  const base: ParsedIngredient = { original: line, isHeader: false, prefix: '', qty: null, qtyMax: null, unit: '', kind: null, single: false, rest: line.trim() };
  if (!base.rest) return base;
  if (isHeaderLine(line)) return { ...base, isHeader: true };
  const { main } = findAmounts(line);
  if (!main) return base;
  if (isImplied(main)) return { ...base, single: true };
  const { unit, qty, max, prefix } = main;
  // השם יכול לבוא גם לפני הכמות: "קמח - 2 כוסות"
  const name = line.slice(0, main.start).replace(LEAD, '').replace(/[\s\-–:,]+$/, '');
  const rest = [unit?.typed ?? '', name, main.between.trim(), line.slice(main.end).trim()].filter(Boolean).join(' ').replace(/(?<=\S)\s*\+\s*/g, ' + ');
  const measured = !!unit && unit.unit.kind !== 'count';
  return { ...base, prefix, qty, qtyMax: max, unit: measured ? unit.typed! : '', kind: measured ? unit.unit.kind : null, rest };
}

/** השורה בשלושה חלקים, כדי להדגיש את הכמות. null כשאין כמות */
export function splitAtAmount(line: string): [before: string, amount: string, after: string] | null {
  const main = isHeaderLine(line) ? null : findAmounts(line).main;
  return main && !isImplied(main) ? [line.slice(0, main.start), line.slice(main.start, main.numberEnd), line.slice(main.numberEnd)] : null;
}

/* ---------- כתיבה ---------- */

const NICE_FRACTIONS: [number, string, number][] = [
  [1 / 4, '¼', 0.04],
  [1 / 3, '⅓', 0.04],
  [1 / 2, '½', 0.04],
  [2 / 3, '⅔', 0.04],
  [3 / 4, '¾', 0.04],
  [1 / 8, '⅛', 0.01],
];

/** מעצב מספר לתצוגה ידידותית: 1.5 → "1½", 0.333 → "⅓", 2.0 → "2", 333.3 → "333" */
export function formatQuantity(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 20) return Math.round(n).toLocaleString('en-US'); // "2,000 גרם"
  const whole = Math.floor(n);
  const frac = n - whole;
  if (frac < 0.04) return String(whole);
  if (frac > 0.96) return String(whole + 1);
  for (const [value, glyph, room] of NICE_FRACTIONS) {
    if (Math.abs(frac - value) < room) return whole ? `${whole}${glyph}` : glyph;
  }
  return String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
}

const inUnit = (kind: Kind, unit: UnitRead | null): UnitRead => (unit?.unit.kind === kind ? unit : { unit: unitOf(kind), form: unitOf(kind).one });

/** "2 כוסות", "כוס ו-2 כפות", "קצת פחות מ-½ כפית", ואחריהם שאר השורה */
function write({ hedge, parts }: Measured, unit: UnitRead | null, after: string, prefix = ''): string {
  if (parts.length === 0) return `קורט${after}`;
  if (parts.length > 1) {
    const words = parts.map(({ n, kind }, i) => {
      const u = inUnit(kind, unit);
      const word = n > 1 ? u.unit.many : u.unit.one;
      const bare = n === 1 && !(i === 0 && prefix) && !word.includes('"');
      return `${i ? (bare ? 'ו' : 'ו-') : ''}${bare ? '' : `${formatQuantity(n)} `}${word}`;
    });
    return `${prefix}${words.join(' ')}${after}`;
  }
  const [{ n, kind }] = parts;
  const start = prefix || (hedge.endsWith('מ') ? `${hedge}-` : hedge);
  if (!unit) return `${start}${formatQuantity(n)}${/^[\s,)+]|^$/.test(after) ? '' : ' '}${after}`;
  const u = inUnit(kind, unit);
  const spoken = hedge.endsWith('מ') && !prefix && n === 1 && meansOne(u);
  return `${spoken ? hedge : `${start}${formatQuantity(n)} `}${inflect(u, after, n)}`;
}

/** כמות עם היחידה והשם שלה, למשל לרשימת הקניות */
export function writeAmount(qty: number, unit: string, name: string): string {
  const read = readUnit(unit || name);
  const after = unit ? ` ${name}` : name.slice(read?.form.length ?? 0);
  return write(inKitchen(qty, read?.unit.kind ?? 'count', read?.unit.whole), read, read || !after ? after : ` ${after}`);
}

function writeScaled(a: Amount, factor: number, after: string): string {
  const { kind, whole } = a.unit?.unit ?? { kind: 'count' as const, whole: false };
  const prefix = /^כ/.test(a.prefix) && !/^כמעט/.test(a.prefix) ? 'כ-' : a.prefix.replace(/מ$/, 'מ-');
  const tail = a.between + after;
  if (a.max === null) {
    const now = inKitchen(a.qty * factor, kind, whole);
    // מ-8 ל-9 מנות: עוף אחד נשאר עוף אחד. "בערך 1 עוף" בכל שורה רק מבלבל
    const same = now.hedge === 'בערך ' && now.parts[0].n === a.qty && Math.abs(factor - 1) <= 0.17;
    return write(same ? { ...now, hedge: '' } : now, a.unit, tail, prefix);
  }
  const low = roughly(a.qty * factor, kind, whole);
  const high = roughly(a.max * factor, kind, whole);
  const [from] = low.parts;
  const [to] = high.parts;
  if (from && low.parts.length === 1 && high.parts.length === 1 && from.kind === to.kind) {
    const same = from.n === to.n ? '' : formatQuantity(from.n) + a.to;
    return write({ hedge: '', parts: [to] }, a.unit, tail, prefix + same);
  }
  return `${write(low, a.unit, '', prefix)} עד ${write(high, a.unit, tail)}`;
}

const NUMBER = '\\d+(?:[.,/]\\d+)?';
/** מספרים שלא גדלים עם המנות: "38%", "3 ס"מ", "ל-8 חלקים", "מידה 4" */
const FIXED = new RegExp(`${NUMBER}\\s*(?:%|אחוז|מעלות|דק(?:ות|ה|')|שעות|ס"מ|סמ|מ"מ)|(?<![א-ת])ל-?\\s*${NUMBER}(?:-${NUMBER})?|(?:מידה|גודל|קוטר|תבנית|מספר|מס'|סוג)\\s+(?:של\\s+)?${NUMBER}|(?<=קמח )0+`, 'g');
const WEIGHT = new RegExp(`${NUMBER}(?:-${NUMBER})?\\s*(?:גרם|גר'?|ג'|ק"ג|קילו|מ"ל|ליטר)(?![א-ת])`, 'g');

/** האם הבנו כל מספר בשורה. אם לא, עדיף להשאיר אותה כמו שהיא מאשר לשנות רק חצי ממנה */
function understood(line: string, amounts: Amount[]): boolean {
  const s = plain(line);
  let left = s.slice(s.match(LEAD)![0].length > amounts[0].start ? 0 : s.match(LEAD)![0].length);
  const offset = s.length - left.length;
  for (const a of [...amounts].reverse()) left = `${left.slice(0, Math.max(0, a.start - offset))}•${left.slice(a.end - offset)}`;
  left = left.replace(FIXED, ' ');
  // "2 קופסאות (160 גרם)", "4 נתחים, 150 גרם כל אחד": המשקל של כל אחד
  const { unit, qty } = amounts[0];
  if ((isPack(unit) && Number.isInteger(qty)) || /(?:^|\s)כל (?:אחד|אחת|יחידה)/.test(left)) left = left.replace(WEIGHT, ' ');
  return !/[\d¼½¾⅓⅔⅛]/.test(left) && !/\+(?!\s*(?:•|קצת|מעט|עוד|קורט|קמצוץ|ל[א-ת]))/.test(left);
}

/** מחשב מחדש שורת מצרך לפי פקטור. בפקטור 1 – מחזיר את השורה כמות שהיא. */
export function scaleIngredient(line: string, factor: number): string {
  if (factor === 1 || !Number.isFinite(factor) || factor <= 0 || isHeaderLine(line)) return line;
  const { main, more } = findAmounts(line);
  const amounts = [main, ...more].filter((a) => a !== null).sort((a, b) => a.start - b.start);
  if (!amounts.length || !understood(line, amounts)) return line;
  // מהסוף להתחלה, כדי שהמקומות של הכמויות הקודמות לא יזוזו
  return amounts
    .reverse()
    .reduce((text, a) => {
      const before = text.slice(0, a.start);
      const scaled = writeScaled(a, factor, text.slice(a.end));
      if (!/(^|\s)[ומ]-?$/.test(before)) return before + scaled;
      // "מיץ מחצי לימון" ← "מיץ מ-1 לימון", בלי "מבערך"
      const amount = scaled.replace(/^בערך /, '');
      return `${before.replace(/-$/, '')}${/^[^א-ת]/.test(amount) ? '-' : ''}${amount}`;
    }, line);
}

export function scaleIngredients(lines: string[], factor: number): string[] {
  return lines.map((l) => scaleIngredient(l, factor));
}

/** פקטור לפי מספר מנות רצוי */
export function servingsFactor(baseServings: number, targetServings: number): number {
  if (!baseServings || baseServings <= 0 || !targetServings || targetServings <= 0) return 1;
  return targetServings / baseServings;
}

/**
 * לוגיקת חישוב כמויות: זיהוי הכמות בתחילת שורת מצרך, הכפלה/חלוקה ועיצוב יפה של התוצאה.
 * העיקרון: בפקטור 1 השורה חוזרת בדיוק כפי שנכתבה.
 */

const UNICODE_FRACTIONS: Record<string, number> = {
  '¼': 1 / 4,
  '½': 1 / 2,
  '¾': 3 / 4,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
  '⅕': 1 / 5,
};

/** מילות כמות בעברית שיכולות לפתוח שורת מצרך. סדר: הארוכות קודם. */
const HEBREW_NUMBER_WORDS: [string, number][] = [
  ['שלושת רבעי', 3 / 4],
  ['שני שליש', 2 / 3],
  ['שני שלישי', 2 / 3],
  ['חצי', 1 / 2],
  ['רבע', 1 / 4],
  ['שליש', 1 / 3],
  ['אחד', 1],
  ['אחת', 1],
  ['שתיים', 2],
  ['שניים', 2],
  ['שתי', 2],
  ['שני', 2],
  ['שלושה', 3],
  ['שלושת', 3],
  ['שלוש', 3],
  ['ארבעה', 4],
  ['ארבעת', 4],
  ['ארבע', 4],
  ['חמישה', 5],
  ['חמש', 5],
  ['שישה', 6],
  ['שש', 6],
  ['שבעה', 7],
  ['שבע', 7],
  ['שמונה', 8],
  ['תשעה', 9],
  ['תשע', 9],
  ['עשרה', 10],
  ['עשר', 10],
];

const SUFFIX_FRACTIONS: Record<string, number> = { חצי: 1 / 2, רבע: 1 / 4 };

/** יחידה/מצרך ביחיד ← ברבים, כדי ש"חצי כוס" ×4 יהפוך ל"2 כוסות". הארוכים קודם. */
const PLURALS: [string, string][] = [
  ['תפוח אדמה', 'תפוחי אדמה'],
  ['שן שום', 'שיני שום'],
  ['כוס', 'כוסות'],
  ['כפית', 'כפיות'],
  ['כף', 'כפות'],
  ['ביצה', 'ביצים'],
  ['חבילה', 'חבילות'],
  ['קופסה', 'קופסאות'],
  ['שקית', 'שקיות'],
  ['פרוסה', 'פרוסות'],
  ['חתיכה', 'חתיכות'],
  ['יחידה', 'יחידות'],
  ['צרור', 'צרורות'],
  ['ענף', 'ענפי'],
  ['בצל', 'בצלים'],
  ['עגבנייה', 'עגבניות'],
  ['עגבניה', 'עגבניות'],
  ['גזר', 'גזרים'],
  ['תפוח', 'תפוחים'],
  ['מלפפון', 'מלפפונים'],
  ['פלפל', 'פלפלים'],
  ['קישוא', 'קישואים'],
  ['חציל', 'חצילים'],
  ['לימון', 'לימונים'],
  ['תפוז', 'תפוזים'],
  ['כרע', 'כרעיים'],
  ['שוק', 'שוקיים'],
  ['כנף', 'כנפיים'],
];

const END = '(?=[\\s,.)]|$)';
const NUM = '\\d+(?:\\.\\d+)?';
const UNI = `[${Object.keys(UNICODE_FRACTIONS).join('')}]`;
// 1 1/2 | 1½ | 1/2 | ½ | 1.5
const AMOUNT = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*${UNI}|\\d+\\/\\d+|${UNI}|${NUM})`;
const AMOUNT_RE = new RegExp(`^(${AMOUNT})(?:\\s*ו[-־]?(חצי|רבע)${END})?`);
const RANGE_RE = new RegExp(`^\\s*[-–]\\s*(${AMOUNT})`);
const APPROX_RE = /^(כ[-־]\s?|כ(?=\d)|~\s?)/;

export function parseAmountToken(token: string): number {
  const t = token.trim();
  let m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = t.match(new RegExp(`^(\\d+)\\s*(${UNI})$`));
  if (m) return Number(m[1]) + UNICODE_FRACTIONS[m[2]];
  m = t.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[2]) === 0 ? NaN : Number(m[1]) / Number(m[2]);
  if (UNICODE_FRACTIONS[t] !== undefined) return UNICODE_FRACTIONS[t];
  return Number(t);
}

export interface ParsedIngredient {
  /** הטקסט המקורי */
  original: string;
  /** שורת כותרת (למשל "לבצק:") – לא מחושבת */
  isHeader: boolean;
  /** "כ-" או "~" שהופיע לפני הכמות */
  prefix: string;
  qty: number | null;
  /** סוף טווח, למשל 3-4 */
  qtyMax: number | null;
  /** שאר השורה אחרי הכמות (כולל היחידה) */
  rest: string;
}

export function isHeaderLine(line: string): boolean {
  const t = line.trim();
  return t.length > 0 && t.length <= 40 && /[:：]$/.test(t);
}

export function parseIngredient(line: string): ParsedIngredient {
  const original = line;
  const base: ParsedIngredient = { original, isHeader: false, prefix: '', qty: null, qtyMax: null, rest: line.trim() };
  let s = line.trim();
  if (!s) return base;
  if (isHeaderLine(s)) return { ...base, isHeader: true };

  let prefix = '';
  const approx = s.match(APPROX_RE);
  if (approx) {
    prefix = approx[0].replace(/\s+$/, '');
    s = s.slice(approx[0].length);
  }

  // 1) כמות מספרית
  const m = s.match(AMOUNT_RE);
  if (m) {
    let qty = parseAmountToken(m[1]);
    if (m[2]) qty += SUFFIX_FRACTIONS[m[2]];
    let after = s.slice(m[0].length);
    let qtyMax: number | null = null;
    const r = after.match(RANGE_RE);
    if (r) {
      qtyMax = parseAmountToken(r[1]);
      after = after.slice(r[0].length);
    }
    if (Number.isFinite(qty)) {
      return { ...base, prefix, qty, qtyMax, rest: after.trim() };
    }
  }

  // 2) מילת כמות בעברית: "חצי כוס סוכר", "שתי ביצים"
  for (const [word, value] of HEBREW_NUMBER_WORDS) {
    if (new RegExp(`^${word}${END}`).test(s)) {
      return { ...base, prefix, qty: value, rest: s.slice(word.length).trim() };
    }
  }

  // 3) "כוס וחצי סוכר" / "כף ורבע"
  const unitFrac = s.match(new RegExp(`^(\\S+)\\s+ו[-־]?(חצי|רבע)${END}`));
  if (unitFrac) {
    const rest = `${unitFrac[1]}${s.slice(unitFrac[0].length)}`;
    return { ...base, prefix, qty: 1 + SUFFIX_FRACTIONS[unitFrac[2]], rest: rest.trim() };
  }

  // 4) "ביצה אחת", "בצל אחד גדול"
  const oneAfter = s.match(new RegExp(`^(\\S+)\\s+(אחד|אחת)${END}`));
  if (oneAfter) {
    const rest = `${oneAfter[1]}${s.slice(oneAfter[0].length)}`;
    return { ...base, prefix, qty: 1, rest: rest.trim() };
  }

  return { ...base, prefix };
}

const NICE_FRACTIONS: [number, string][] = [
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
];

/** מעצב מספר לתצוגה ידידותית: 1.5 → "1½", 0.333 → "⅓", 2.0 → "2", 333.3 → "333" */
export function formatQuantity(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 20) return String(Math.round(n));
  let whole = Math.floor(n);
  const frac = n - whole;
  if (frac < 0.04) return String(whole);
  if (frac > 0.96) return String(whole + 1);
  for (const [value, glyph] of NICE_FRACTIONS) {
    if (Math.abs(frac - value) < 0.04) return whole ? `${whole}${glyph}` : glyph;
  }
  if (n >= 10) return String(Math.round(n));
  const rounded = Math.round(n * 10) / 10;
  whole = Math.floor(rounded);
  return rounded === whole ? String(whole) : String(rounded);
}

/** מתאים יחיד/רבים של המילה הראשונה לכמות החדשה */
export function adjustUnit(rest: string, qty: number): string {
  for (const [singular, plural] of PLURALS) {
    const from = qty > 1 ? singular : plural;
    const to = qty > 1 ? plural : singular;
    if (rest === from || rest.startsWith(`${from} `) || rest.startsWith(`${from},`)) {
      return to + rest.slice(from.length);
    }
  }
  return rest;
}

/** מחשב מחדש שורת מצרך לפי פקטור. בפקטור 1 – מחזיר את השורה כמות שהיא. */
export function scaleIngredient(line: string, factor: number): string {
  if (factor === 1 || !Number.isFinite(factor) || factor <= 0) return line;
  const p = parseIngredient(line);
  if (p.isHeader || p.qty === null) return line;
  const qty = p.qty * factor;
  const qtyMax = p.qtyMax !== null ? p.qtyMax * factor : null;
  const amount = qtyMax !== null ? `${formatQuantity(qty)}-${formatQuantity(qtyMax)}` : formatQuantity(qty);
  const rest = adjustUnit(p.rest, qtyMax ?? qty);
  const prefix = p.prefix ? (p.prefix.endsWith('-') || p.prefix === '~' ? p.prefix : `${p.prefix}-`) : '';
  return `${prefix}${amount}${rest ? ` ${rest}` : ''}`;
}

export function scaleIngredients(lines: string[], factor: number): string[] {
  return lines.map((l) => scaleIngredient(l, factor));
}

/** פקטור לפי מספר מנות רצוי */
export function servingsFactor(baseServings: number, targetServings: number): number {
  if (!baseServings || baseServings <= 0 || !targetServings || targetServings <= 0) return 1;
  return targetServings / baseServings;
}

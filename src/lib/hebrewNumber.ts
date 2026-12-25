/**
 * קריאת מספר מתחילת טקסט, כמו שכותבים בבית: "2", "1½", "1 1/2", "1,5", "שתיים וחצי", "שני שליש", "מאתיים וחמישים".
 */

const FRACTION_GLYPHS: Record<string, number> = {
  '¼': 1 / 4, '½': 1 / 2, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅕': 1 / 5, '⅖': 2 / 5, '⅙': 1 / 6,
  '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const GLYPH = `[${Object.keys(FRACTION_GLYPHS).join('')}]`;

/** סוף מילה: "חצי" הוא כמות, "חציל" לא */
const END = '(?![א-ת])';

const FRACTION_WORDS: [string, number][] = [
  ['שלוש(?:ת|ה)?[\\s-]+רבע(?:י|ים)?', 3 / 4],
  ['ש(?:ני|תי)[\\s-]+שליש(?:י|ים)?', 2 / 3],
  ['חצי', 1 / 2],
  ['רבע', 1 / 4],
  ['שליש', 1 / 3],
  ['שמינית', 1 / 8],
];
const FRACTION = `(?:${FRACTION_WORDS.map(([w]) => w).join('|')})`;

const ONES: [string, number][] = [
  ['אחד|אחת', 1],
  ['שתיים|שתים|שניים|שנים|שתי|שני', 2],
  ['שלושה|שלושת|שלוש', 3],
  ['ארבעה|ארבעת|ארבע', 4],
  ['חמישה|חמשת|חמש', 5],
  ['שישה|ששת|שש', 6],
  ['שבעה|שבעת|שבע', 7],
  ['שמונה|שמונת', 8],
  ['תשעה|תשעת|תשע', 9],
];
const TENS: [string, number][] = [
  ['עשרים', 20], ['שלושים', 30], ['ארבעים', 40], ['חמישים', 50], ['שישים', 60], ['שבעים', 70], ['שמונים', 80], ['תשעים', 90],
];
const ONE = ONES.map(([w]) => w).join('|');
const TEN = TENS.map(([w]) => w).join('|');

type Value = (m: RegExpMatchArray) => number;
/** תבנית, ומה היא שווה. הסדר חשוב: הארוכה קודם */
const PATTERNS: [string, Value][] = [
  [`(\\d+)\\s*(${GLYPH})`, (m) => Number(m[1]) + FRACTION_GLYPHS[m[2]]],
  // מקף בין שלם לשבר קטן מאחד ("1-1/2") הוא אחד וחצי, ולא טווח
  ['(\\d+)(?:\\s+|-)([1-9])\\/([2-9])(?!\\d)', (m) => (Number(m[2]) < Number(m[3]) ? Number(m[1]) + Number(m[2]) / Number(m[3]) : NaN)],
  // מימין לשמאל קל להקליד קודם את השבר: "½1 כוסות"
  [`(${GLYPH})(\\d+)`, (m) => FRACTION_GLYPHS[m[1]] + Number(m[2])],
  ['([1-9])\\/([2-9])\\s+(\\d+)(?=\\s+(?:כוס|כפ|כף))', (m) => Number(m[1]) / Number(m[2]) + Number(m[3])],
  ['(\\d+)\\/([1-9]\\d*)', (m) => Number(m[1]) / Number(m[2])],
  [`(${GLYPH})`, (m) => FRACTION_GLYPHS[m[1]]],
  ['(\\d{1,3}(?:,\\d{3})+)(?!\\d)', (m) => Number(m[1].replaceAll(',', ''))],
  ['(\\d+)[.,](\\d+)', (m) => Number(`${m[1]}.${m[2]}`)],
  ['(\\d+)', (m) => Number(m[1])],
  ...FRACTION_WORDS.map(([w, value]): [string, Value] => [`${w}${END}`, () => value]),
  [`(?:(מאה)|(מאתיים)|(${ONE})\\s+מאות)(?:\\s+ו?-?(${TEN}))?${END}`, (m) => (m[1] ? 100 : m[2] ? 200 : 100 * valueOf(ONES, m[3])) + valueOf(TENS, m[4])],
  [`(${ONE})\\s+עשרה?${END}`, (m) => 10 + valueOf(ONES, m[1])],
  [`(${TEN})(?:\\s+ו(${ONE}))?${END}`, (m) => valueOf(TENS, m[1]) + valueOf(ONES, m[2])],
  [`(?:עשרה|עשרת|עשר)${END}`, () => 10],
  [`(${ONE})${END}`, (m) => valueOf(ONES, m[1])],
  [`זוג${END}`, () => 2],
  [`תריסר${END}`, () => 12],
];
const NUMBERS = PATTERNS.map(([pattern, value]): [RegExp, Value] => [new RegExp(`^${pattern}`), value]);

function valueOf(table: [string, number][], word: string | undefined): number {
  return word ? table.find(([forms]) => forms.split('|').includes(word))![1] : 0;
}

export interface NumberRead {
  value: number;
  length: number;
}

const AND_FRACTION = new RegExp(`^\\s*ו-?\\s*(${FRACTION})${END}`);
const AND_DIGITS = new RegExp(`^\\s*ו-?\\s*(?:(${GLYPH})|([1-9])\\/([2-9])(?!\\d))`);

/** "וחצי", "ושלושת רבעי", "ו-1/2" שבאים אחרי מספר או אחרי יחידה */
export function readAndFraction(s: string): NumberRead | null {
  const digits = s.match(AND_DIGITS);
  if (digits) return { value: digits[1] ? FRACTION_GLYPHS[digits[1]] : Number(digits[2]) / Number(digits[3]), length: digits[0].length };
  const m = s.match(AND_FRACTION);
  return m && { value: FRACTION_WORDS.find(([w]) => new RegExp(`^${w}$`).test(m[1]))![1], length: m[0].length };
}

export function readNumber(s: string): NumberRead | null {
  for (const [re, value] of NUMBERS) {
    const m = s.match(re);
    const n = m ? value(m) : NaN;
    if (!m || !Number.isFinite(n)) continue;
    const more = Number.isInteger(n) ? readAndFraction(s.slice(m[0].length)) : null;
    return { value: n + (more?.value ?? 0), length: m[0].length + (more?.length ?? 0) };
  }
  return null;
}

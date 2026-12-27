import type { SitePage } from './pages';

/**
 * משווה מה שיצא מהייבוא למה שכתוב בדף. במכוון לא נשען על הקוד של האפליקציה:
 * טעות שלנו בפענוח של כמות לא יכולה להסתיר את עצמה כאן.
 */
const clean = (s: string) =>
  s
    .replace(/[־–—]/g, '-')
    .replace(/[\u0591-\u05c7\u200e\u200f]/g, '')
    .replace(/[״“”]/g, '"')
    .replace(/[׳’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const WORDS: [RegExp, number][] = [
  [/שלושת רבעי/g, 0.75],
  [/שני שליש/g, 2 / 3],
  [/(?<![א-ת])ו?חצי(?![א-ת])/g, 0.5],
  [/(?<![א-ת])ו?רבע(?![א-ת])/g, 0.25],
  [/(?<![א-ת])ו?שליש(?![א-ת])/g, 1 / 3],
];

/** כל המספרים בשורה. "1 3/4", "1¾", "אחד ורבע" ו-"3/4 1" הם מספר אחד */
export function numbersIn(text: string): number[] {
  let s = clean(text).replace(/(\d+) ?\/ ?(\d+)/g, (_, a, b) => ` f${Number(a) / Number(b)} `);
  for (const [sign, n] of Object.entries(FRACTIONS)) s = s.replaceAll(sign, ` f${n} `);
  for (const [word, n] of WORDS) s = s.replace(word, ` f${n} `);
  // יחידה באמצע: "כוס ושליש", "1 כוס ורבע"
  s = s.replace(/(?<![א-ת])(?:1 )?(כוס|כף|כפית) (f0\.\d+)/g, (_, unit, f) => ` ${unit} 1 ${f} `);
  const found: number[] = [];
  let whole: number | null = null;
  for (const [token] of s.matchAll(/f?\d+(?:\.\d+)?/g)) {
    if (!token.startsWith('f')) {
      found.push(Number(token));
      whole = found.length - 1;
      continue;
    }
    const part = Number(token.slice(1));
    if (whole !== null && Number.isInteger(found[whole]) && new RegExp(`(?<![\\d.])${found[whole]}\\s+(?:ו|כוסות? |כפיות |כפות )?\\s*${token.replace('.', '\\.')}`).test(s)) found[whole] += part;
    else found.push(part);
    whole = null;
  }
  return found;
}

const UNITS: [string, RegExp][] = [
  ['כוס', /(?<![א-ת])כוס(?:ות)?(?![א-ת])/],
  ['כפית', /(?<![א-ת])כפי(?:ת|ות)(?![א-ת])/],
  ['כף', /(?<![א-ת])(?:כף|כפות)(?![א-ת])/],
  ['גרם', /(?<![א-ת"])(?:גרם|גר'?|ג'?)(?![א-ת"])/],
  ['קילו', /(?<![א-ת])(?:ק"ג|קילו(?:גרם)?)(?![א-ת])/],
  ['מ"ל', /מ"ל|מיליליטר/],
  ['ליטר', /(?<![א-ת])ליטר/],
];
export const unitsIn = (text: string) => UNITS.filter(([, re]) => re.test(clean(text))).map(([name]) => name);

const words = (s: string) => clean(s).replace(/[^א-ת0-9%'" ]/g, ' ').split(' ').map((w) => w.replace(/^["']+|"+$/g, '')).filter(Boolean);
/** כל המילים של השם נמצאות בשורה, גם אם הן עם אות שימוש לפני */
export const hasName = (line: string, name: string) => {
  const there = words(line);
  return words(name).every((w) => there.some((t) => t === w || t.replace(/^[והבלמש]/, '') === w.replace(/^[והבלמש]/, '')));
};
export const hasAmount = (line: string, amount: string) => {
  const there = numbersIn(line);
  const units = unitsIn(line);
  return numbersIn(amount).every((n) => there.some((t) => Math.abs(t - n) < 0.01)) && unitsIn(amount).every((u) => units.includes(u));
};

export interface Verdict {
  /** מצרכים שכתובים בדף ולא הגיעו */
  missing: string[];
  /** המצרך הגיע, והכמות שונה */
  wrong: string[];
  /** שורות שאינן מצרך */
  foreign: string[];
}

/** "5 קילו בשר" כשבדף כתוב "קילו בשר מספר 5": המספר שבתחילת השורה חייב להיות הכמות שכתובה בדף */
const opensWrong = (line: string, name: string, amount: string) => {
  const [first] = numbersIn(line);
  return /^[^א-ת]*[\d½¼¾⅓⅔]/.test(clean(line)) && ![...numbersIn(amount), ...numbersIn(name)].some((n) => Math.abs(n - first) < 0.01);
};

/** מה שאינו הוראה: שם של שדה, עיצוב, שורה שחוזרת, או סיפור שלם שנכנס לשלבים */
export function oddSteps(steps: string[]): string[] {
  const odd = steps.filter((s, i) => !/[א-ת]/.test(s) || /\{[^}]*:|field_?[\da-f]{6}|https?:/.test(s) || steps.indexOf(s) !== i);
  return steps.length > 35 ? [...odd, `${steps.length} שלבים`] : odd;
}

export function compare(page: SitePage, got: string[]): Verdict {
  const left = got.filter((line) => !line.trim().endsWith(':'));
  const verdict: Verdict = { missing: [], wrong: [], foreign: [] };
  const take = (test: (line: string) => boolean) => {
    const i = left.findIndex(test);
    return i < 0 ? null : left.splice(i, 1)[0];
  };
  // קודם מה שמתאים גם בשם וגם בכמות, כדי ש"סוכר" של הקרם לא ייקח את הסוכר של הבצק
  const later = page.ingredients.filter(([name, amount]) => take((line) => hasName(line, name) && hasAmount(line, amount) && !opensWrong(line, name, amount)) === null);
  for (const [name, amount] of later) {
    const line = take((l) => hasName(l, name));
    if (line === null) verdict.missing.push(`${amount} ${name}`.trim());
    else verdict.wrong.push(`${name}: "${amount}" הפך ל-"${line}"`);
  }
  verdict.foreign = left;
  return verdict;
}

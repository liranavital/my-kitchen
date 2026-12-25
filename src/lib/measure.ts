/**
 * כמות מחושבת, במידות שיש במגירה: כוסות עם רבעים ושלישים, כפות, כפיות, וגרמים עגולים.
 * אין כוס של 0.4, ולכן 0.4 כוס הופכת ל-6 כפות.
 */
import type { Kind } from './units';

interface Part {
  n: number;
  kind: Kind;
}

export interface Measured {
  /** כשאין מידה קרובה מספיק: "קצת פחות מ-½ כפית", "בערך 11 ביצים" */
  hedge: '' | 'קצת יותר מ' | 'קצת פחות מ' | 'פחות מ' | 'בערך ';
  /** "כוס ו-2 כפות" הם שני חלקים. רשימה ריקה היא קורט */
  parts: Part[];
}

const WHOLE = [0, 1];
const HALVES = [0, 1 / 2, 1];
const QUARTERS = [0, 1 / 4, 1 / 2, 3 / 4, 1];
const CUP_LINES = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];

/** הטעות היחסית שאף אחד לא ירגיש בסיר */
const CLOSE = 0.07;
const off = (exact: number, shown: number) => Math.abs(exact - shown) / exact;

/** שלם פשוט מחצי, וחצי פשוט מרבע */
const fuss = (m: number) => (Number.isInteger(m) ? 0 : Number.isInteger(m * 2) ? 1 : 2);

/** המידה הקרובה ביותר, ובתיקו הפשוטה: "קצת פחות מחצי" ולא "קצת יותר מרבע" */
function nearest(x: number, marks: number[]): number {
  const all = marks.map((m) => Math.floor(x) + m).filter((m) => m > 0);
  return all.reduce((best, m) => {
    const closer = Math.abs(best - x) - Math.abs(m - x);
    return closer > 1e-9 || (closer > -1e-9 && fuss(m) < fuss(best)) ? m : best;
  });
}

/** הסימון הגס ביותר שעדיין קרוב מספיק */
function simplest(x: number, scales: number[][]): number | null {
  for (const marks of scales) {
    const n = nearest(x, marks);
    if (off(x, n) <= CLOSE) return n;
  }
  return null;
}

const exact = (...parts: Part[]): Measured => ({ hedge: '', parts });
const about = (x: number, n: number, kind: Kind): Measured => ({ hedge: off(x, n) <= CLOSE ? '' : x > n ? 'קצת יותר מ' : 'קצת פחות מ', parts: [{ n, kind }] });

function cups(x: number): Measured {
  const line = nearest(x, CUP_LINES);
  if (off(x, line) <= 0.03) return exact({ n: line, kind: 'cup' });
  if (x < 1 / 2) return tablespoons(x * 16);
  const base = Math.max(...CUP_LINES.map((m) => Math.floor(x) + m).filter((m) => m <= x));
  return exact({ n: base, kind: 'cup' }, { n: Math.max(1, Math.round((x - base) * 16)), kind: 'tbsp' });
}

function tablespoons(x: number): Measured {
  const n = simplest(x, [WHOLE, HALVES]);
  if (n) return exact({ n, kind: 'tbsp' });
  if (x < 1) return teaspoons(x * 3);
  const base = Math.floor(x * 2) / 2;
  return exact({ n: base, kind: 'tbsp' }, { n: nearest((x - base) * 3, QUARTERS), kind: 'tsp' });
}

function teaspoons(x: number): Measured {
  if (x <= 0.15) return exact();
  return about(x, nearest(x, QUARTERS), 'tsp');
}

/** משקל ונפח במאזניים או בכוס מדידה: גרמים שלמים, ומעל 50 בקפיצות של 5 */
function small(x: number, kind: 'gram' | 'ml'): Measured {
  if (x > 50) return exact({ n: Math.round(x / 5) * 5, kind });
  if (x >= 10) return exact({ n: Math.round(x), kind });
  return exact({ n: simplest(x, [WHOLE, HALVES]) ?? nearest(x, QUARTERS), kind });
}

function big(amount: number, kind: 'kilo' | 'liter'): Measured {
  // "1 ק"ג ו-690 גרם" זו לא כמות שקונים. מעל קילו עשרה גרם לכאן או לכאן לא משנים
  const x = amount > 1 ? Math.round(amount * 40) / 40 : amount;
  const n = nearest(x, QUARTERS);
  if (off(x, n) <= 0.01) return exact({ n, kind });
  const rest = kind === 'kilo' ? 'gram' : 'ml';
  const whole = Math.floor(x);
  const more = small((x - whole) * 1000, rest);
  return whole ? exact({ n: whole, kind }, ...more.parts) : more;
}

/** מחבילה אפשר לקחת רבע */
function packs(x: number): Measured {
  if (x >= 10) return exact({ n: Math.round(x), kind: 'pack' });
  return about(x, simplest(x, [WHOLE]) ?? nearest(x, x < 0.2 ? [1 / 8, 1 / 4] : CUP_LINES), 'pack');
}

/** בצל חוצים, אבל 10½ ביצים או 1¾ בצלים אף אחד לא שם: מעגלים, ואם זה שינה את הכמות אומרים "בערך" */
function things(x: number, kind: 'piece' | 'count', whole: boolean): Measured {
  if (x < 0.2) return { hedge: 'פחות מ', parts: [{ n: 1 / 4, kind }] };
  const n = x >= 4 || (whole && x >= 1) ? Math.round(x) : nearest(x, x < 0.45 ? [1 / 4, 1 / 3, 1 / 2] : HALVES);
  return { hedge: off(x, n) > 0.04 ? 'בערך ' : '', parts: [{ n, kind }] };
}

export function inKitchen(qty: number, kind: Kind, whole = false): Measured {
  switch (kind) {
    case 'cup':
      return cups(qty);
    case 'tbsp':
      return tablespoons(qty);
    case 'tsp':
      return teaspoons(qty);
    case 'gram':
    case 'ml':
      return small(qty, kind);
    case 'kilo':
    case 'liter':
      return big(qty, kind);
    case 'pack':
      return packs(qty);
    default:
      return things(qty, kind, whole);
  }
}

/** כמה כוסות לקנות: הסימון הבא על הכוס. "כוס ו-2 כפות סוכר" בסופר זה פשוט 1¼ */
export const cupsToBuy = (x: number): number => Math.min(...CUP_LINES.map((m) => Math.floor(x) + m).filter((m) => m > 0 && m >= x * 0.97));

/** קצה של טווח ("2-3 כפות") הוא ממילא בערך, ולכן מספיקה מידה אחת פשוטה */
export function roughly(qty: number, kind: Kind, whole = false): Measured {
  const n = kind === 'cup' ? nearest(qty, CUP_LINES) : kind === 'tbsp' ? nearest(qty, HALVES) : null;
  return n && off(qty, n) <= 0.13 ? exact({ n, kind }) : { ...inKitchen(qty, kind, whole), hedge: '' };
}

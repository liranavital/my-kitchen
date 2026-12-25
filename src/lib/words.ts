/**
 * מילים בעברית, כמו שמקלידים אותן בחיפוש: "עוגות" ו"עוגת" הן אותה מילה, "בתנור" הוא "תנור",
 * ו"שקולד" הוא כנראה "שוקולד". הכול עובד על טקסט שכבר עבר normalize.
 */

export interface Word {
  text: string;
  /** המילה, ואחריה המילה בלי אות השימוש שלפניה ("לשבת", "שבת") */
  bare: string[];
  /** המשותף ליחיד, לרבים ולסמיכות. שתי מילים שיש להן צורה משותפת הן אותה מילה */
  forms: string[];
}

/** כתיב מלא וחסר: "עוגייה" ו"עוגיה", "פרווה" ו"פרוה" */
export const fold = (text: string): string => text.replace(/י{2,}/g, 'י').replace(/ו{2,}/g, 'ו');

/** אחרי ב' צריך לפחות ארבע אותיות: "בשרי" הוא לא "שרי" */
const PREFIX = /^(?:ו?[הל]|ו|[מש]ה)(?=.{3})|^ו?ב(?=.{4})/;

/**
 * הסוף של המילה, והקבוצות שהוא יכול להתחלף איתן.
 * f: עוגה, עוגת, עוגות. m: סלט, סלטים, סלטי. x: ביצה, ביצים. y: ירק, ירקות.
 * "שמן" ו"שמנת" נשארות מילים שונות, כי ל-ת לבד אין קבוצה משותפת עם מילה בלי סיומת.
 */
const ENDINGS: [string, string][] = [
  ['ות', 'fy'],
  ['ימ', 'mx'],
  ['ה', 'fx'],
  ['א', 'f'],
  ['ת', 'f'],
  ['י', 'm'],
];

/** מילים שהסוף שלהן הוא חלק מהן: "פירה" הוא לא "פירות", ויום "שישי" הוא לא עוגת "שיש" */
const FIXED = new Set(['פירה', 'קפה', 'סויה', 'שישי']);

function formsOf(text: string, shortestRoot: number): string[] {
  const forms = [`${text}m`, `${text}y`];
  if (FIXED.has(text)) return forms;
  for (const [ending, groups] of ENDINGS) {
    const root = text.slice(0, -ending.length);
    if (text.endsWith(ending) && root.length >= shortestRoot) for (const g of groups) forms.push(root + g);
  }
  return forms;
}

/** אותן מילים חוזרות בכל הספר, ולכן כל מילה מפוענחת פעם אחת */
const known = new Map<string, Word>();

export function wordOf(text: string): Word {
  let word = known.get(text);
  if (!word) {
    const stripped = text.replace(PREFIX, '');
    word = stripped === text ? { text, bare: [text], forms: formsOf(text, 2) } : { text, bare: [text, stripped], forms: [...formsOf(text, 2), ...formsOf(stripped, 3)] };
    known.set(text, word);
  }
  return word;
}

/** 4 אותה מילה. 3 צורה אחרת שלה. 2 התחלה שלה. 1 התחלה שלה אחרי אות שימוש. 0 מילה אחרת */
export type Match = 0 | 1 | 2 | 3 | 4;

export function matchWord(typed: Word, word: Word): Match {
  if (typed.text === word.text) return 4;
  if (typed.text.length > 1 && typed.forms.some((f) => word.forms.includes(f))) return 3;
  if (word.text.startsWith(typed.text)) return 2;
  // בלי אות השימוש שלוש אותיות הן מעט מדי: "מלבי" הוא לא "לביבות", ו"צלי" הוא לא "בצלים"
  if (typed.text.length > 3 && word.bare[1]?.startsWith(typed.text)) return 1;
  return typed.bare[1]?.length > 3 && word.text.startsWith(typed.bare[1]) ? 1 : 0;
}

// ---- טעות הקלדה אחת ----

const SOUND_ALIKE = ['אעה', 'בו', 'טת', 'כק', 'כח', 'סש', 'סצ', 'סז'];
const alike = (a: string, b: string) => a === b || SOUND_ALIKE.some((g) => g.includes(a) && g.includes(b));

/**
 * כמה ההבדל הוא טעות סבירה. 1: אות חסרה, מיותרת, דומה בצליל, או שתיים שהתחלפו במקום.
 * 2: אות אחרת לגמרי. Infinity: יותר מטעות אחת.
 */
export function slip(typed: string, word: string): number {
  if (Math.abs(typed.length - word.length) > 1) return Infinity;
  let start = 0;
  while (start < typed.length && typed[start] === word[start]) start++;
  let end = 0;
  while (end < Math.min(typed.length, word.length) - start && typed.at(-1 - end) === word.at(-1 - end)) end++;
  // מה ששונה, אחרי שמורידים את ההתחלה ואת הסוף המשותפים
  const a = typed.slice(start, typed.length - end);
  const b = word.slice(start, word.length - end);
  const oneMissing = a.length + b.length < 2;
  const swapped = a.length === 2 && a === b[1] + b[0];
  if (oneMissing || swapped) return 1;
  if (a.length !== 1 || b.length !== 1) return Infinity;
  if (alike(a, b)) return 1;
  // במילה של ארבע אותיות טעות באות הראשונה היא כבר מילה אחרת
  return typed.length < 5 && start === 0 ? Infinity : 2;
}

/** היחיד והרבים: "קצצה" היא "קציצות". בשורש של שלוש אותיות רק אות חסרה, כי "פיתה" היא לא "פיצות" */
function rootSlip(typed: string, word: string): number {
  // האות האחרונה היא הקבוצה מ-ENDINGS, והיא חייבת להיות זהה
  const sameGroup = typed.at(-1) === word.at(-1) && !typed.endsWith('y');
  const tooShort = Math.min(typed.length, word.length) < 4 || (typed.length < 5 && typed.length === word.length);
  return sameGroup && !tooShort ? slip(typed.slice(0, -1), word.slice(0, -1)) : Infinity;
}

/**
 * כמה רחוקה המילה השלמה ממה שנכתב. רק למילים של ארבע אותיות ויותר.
 * מילה של שלוש, כשיש לידה מילה נוספת ("עגת שוקולד"), יכולה רק להיות חסרה אות באמצע.
 */
export function slipTo(typed: Word, word: Word, alone = true): number {
  const [a, b] = [typed.text, word.text];
  if (a.length === 3 && !alone) {
    const sameEnds = b.length === 4 && a[0] === b[0] && a[2] === b[3];
    return sameEnds && slip(a, b) === 1 ? 1 : Infinity;
  }
  if (a.length < 4 || b.length < 3) return Infinity;
  const whole = word.bare.map((w) => slip(a, w));
  const roots = typed.forms.flatMap((f) => word.forms.map((g) => rootSlip(f, g)));
  return Math.min(...whole, ...roots);
}

/** כמה רחוקה ההתחלה של המילה, בזמן שעוד מקלידים: "שקול" בדרך ל"שוקולד" */
export function slipToStart(typed: Word, word: Word): number {
  const n = typed.text.length;
  if (n < 4 || word.text.includes('~')) return Infinity;
  return Math.min(...[n - 1, n, n + 1].filter((len) => len <= word.text.length).map((len) => slip(typed.text, word.text.slice(0, len))));
}

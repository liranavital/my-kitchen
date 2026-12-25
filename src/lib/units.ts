/** יחידות מידה, אריזות ומצרכים שסופרים: איך הם נקראים ביחיד, ברבים ולפני שם של מצרך */

export type Kind = 'cup' | 'tbsp' | 'tsp' | 'kilo' | 'gram' | 'liter' | 'ml' | 'pack' | 'count';

export interface Unit {
  kind: Kind;
  one: string;
  many: string;
  /** לפני שם של מצרך: "קופסת טונה", "ענפי רוזמרין" */
  oneOf: string;
  manyOf: string;
}

const unit = (kind: Kind, one: string, many = one, oneOf = one, manyOf = many): Unit => ({ kind, one, many, oneOf, manyOf });

/** הראשונה מכל סוג היא זו שכותבים כשהכמות החדשה עוברת ליחידה אחרת */
const UNITS: Unit[] = [
  unit('cup', 'כוס', 'כוסות'),
  unit('tbsp', 'כף', 'כפות'),
  unit('tsp', 'כפית', 'כפיות'),
  ...['גרם', "גר'", 'גר', "ג'", 'ג'].map((w) => unit('gram', w)),
  ...['ק"ג', 'קג', 'קילו', 'קילוגרם'].map((w) => unit('kilo', w)),
  ...['מ"ל', 'מל', 'מיליליטר', 'סמ"ק'].map((w) => unit('ml', w)),
  unit('liter', 'ליטר'),
  unit('liter', 'ליטר', 'ליטרים'),

  unit('pack', 'חבילה', 'חבילות', 'חבילת'),
  unit('pack', 'שקית', 'שקיות'),
  unit('pack', 'קופסה', 'קופסאות', 'קופסת'),
  unit('pack', 'קופסא', 'קופסאות', 'קופסת'),
  unit('pack', 'פחית', 'פחיות'),
  unit('pack', 'צנצנת', 'צנצנות'),
  unit('pack', 'בקבוק', 'בקבוקים', 'בקבוק', 'בקבוקי'),
  unit('pack', 'מיכל', 'מיכלים', 'מיכל', 'מיכלי'),
  unit('pack', 'גביע', 'גביעים', 'גביע', 'גביעי'),
  unit('pack', 'קרטון', 'קרטונים', 'קרטון', 'קרטוני'),
  unit('pack', 'סלסלה', 'סלסלות', 'סלסלת'),
  unit('pack', 'מגש', 'מגשים', 'מגש', 'מגשי'),
  unit('pack', 'כוסית', 'כוסיות'),
  unit('pack', 'פרוסה', 'פרוסות', 'פרוסת'),
  unit('pack', 'חתיכה', 'חתיכות', 'חתיכת'),
  unit('pack', 'יחידה', 'יחידות', 'יחידת'),
  unit('pack', 'צרור', 'צרורות'),
  unit('pack', 'חופן', 'חופנים', 'חופן', 'חופני'),
  unit('pack', 'שן', 'שיניים', 'שן', 'שיני'),
  unit('pack', 'ראש', 'ראשים', 'ראש', 'ראשי'),
  unit('pack', 'ענף', 'ענפים', 'ענף', 'ענפי'),
  unit('pack', 'גבעול', 'גבעולים', 'גבעול', 'גבעולי'),
  unit('pack', 'קלח', 'קלחים', 'קלח', 'קלחי'),

  unit('count', 'תפוח אדמה', 'תפוחי אדמה'),
  unit('count', 'ביצה', 'ביצים'),
  unit('count', 'חלמון', 'חלמונים'),
  unit('count', 'חלבון', 'חלבונים'),
  unit('count', 'בצל', 'בצלים'),
  unit('count', 'עגבנייה', 'עגבניות'),
  unit('count', 'עגבניה', 'עגבניות'),
  unit('count', 'גזר', 'גזרים'),
  unit('count', 'תפוח', 'תפוחים', 'תפוח', 'תפוחי'),
  unit('count', 'מלפפון', 'מלפפונים'),
  unit('count', 'פלפל', 'פלפלים'),
  unit('count', 'קישוא', 'קישואים'),
  unit('count', 'חציל', 'חצילים'),
  unit('count', 'לימון', 'לימונים'),
  unit('count', 'תפוז', 'תפוזים'),
  unit('count', 'בטטה', 'בטטות'),
  unit('count', 'בננה', 'בננות'),
  unit('count', 'סלק', 'סלקים'),
  unit('count', 'כרוב', 'כרובים'),
  unit('count', 'כרובית', 'כרוביות'),
  unit('count', 'שומר', 'שומרים'),
  unit('count', 'שורש', 'שורשים', 'שורש', 'שורשי'),
  unit('count', 'עלה', 'עלים', 'עלה', 'עלי'),
  unit('count', 'מקל', 'מקלות'),
  unit('count', 'קובייה', 'קוביות', 'קוביית'),
  unit('count', 'פיתה', 'פיתות'),
  unit('count', 'לחמנייה', 'לחמניות'),
  unit('count', 'עוף', 'עופות'),
  unit('count', 'דג', 'דגים'),
  unit('count', 'כרע', 'כרעיים', 'כרע', 'כרעי'),
  unit('count', 'שוק', 'שוקיים', 'שוק', 'שוקי'),
  unit('count', 'כנף', 'כנפיים', 'כנף', 'כנפי'),
  unit('count', 'מנה', 'מנות', 'מנת'),
];

const FORMS = UNITS.flatMap((u) => [...new Set([u.one, u.many, u.oneOf, u.manyOf])].map((form) => ({ form, unit: u }))).sort((a, b) => b.form.length - a.form.length);

export const unitOf = (kind: Kind): Unit => UNITS.find((u) => u.kind === kind)!;

export interface UnitRead {
  unit: Unit;
  form: string;
  /** בדיוק כמו שהיא כתבה, כולל סוג הגרשיים */
  typed?: string;
}

/** גרשיים של מקלדת עברית ומקפים ארוכים הופכים לסימן אחד, בלי לשנות את אורך הטקסט */
export const plain = (s: string): string => s.replace(/[״“”]/g, '"').replace(/[׳’‘`]/g, "'").replace(/[־–—‑]/g, '-').replace(/⁄/g, '/').replace(/\s/g, ' ');

/** יחידה או מצרך ספיר בתחילת הטקסט, מילה שלמה בלבד */
export function readUnit(s: string): UnitRead | null {
  const text = plain(s);
  return FORMS.find(({ form }) => text.startsWith(form) && !/^[א-ת"'\w]/.test(text.slice(form.length))) ?? null;
}

/** יחידה שכתובה בלי מספר ומשמעותה אחת: "כוס סוכר", "חבילת שמרים" */
export const meansOne = ({ unit: u, form }: UnitRead): boolean => (form === u.one || form === u.oneOf) && !['gram', 'ml', 'count'].includes(u.kind);

/* ---------- יחיד ורבים ---------- */

const soft = (w: string) => w.replace(/[םןץףך]$/, (c) => ({ ם: 'מ', ן: 'נ', ץ: 'צ', ף: 'פ', ך: 'כ' })[c]!);
const REGULAR =
  'גדול קטן קצוץ קלוף פרוס חתוך מגורר סחוט שלם בשל יבש אדום ירוק צהוב כתום סגול לבן שחור חריף מתוק חמוץ טחון כתוש מבושל רך שטוף מרוסק קפוא טרוף מלא גדוש שטוח שלוק עגול ארוך עבה מקולף מגולען מיובש מופשר צלוי';
const TO_MANY = new Map([
  ...REGULAR.split(' ').flatMap((w): [string, string][] => [[w, `${soft(w)}ים`], [`${soft(w)}ה`, `${soft(w)}ות`]]),
  ['בינוני', 'בינוניים'], ['בינונית', 'בינוניות'],
  ['טרי', 'טריים'], ['טריה', 'טריות'], ['טרייה', 'טריות'],
  ['חצוי', 'חצויים'], ['חצויה', 'חצויות'],
  ['קלוי', 'קלויים'], ['קלויה', 'קלויות'],
  ['קשה', 'קשות'],
] as [string, string][]);
const TO_ONE = new Map([...TO_MANY].map(([one, many]) => [many, one]));

/** מתאים את התארים שמיד אחרי השם: "בצל גדול קצוץ" ← "בצלים גדולים קצוצים" */
function adjustAdjectives(after: string, table: Map<string, string>): string {
  const m = after.match(/^(\s+)(ו?)([א-ת]+)(?![א-ת])/);
  const next = m && table.get(m[3]);
  return next ? `${m[1]}${m[2]}${next}${adjustAdjectives(after.slice(m[0].length), table)}` : after;
}
const isAdjective = (w: string) => TO_MANY.has(w) || TO_ONE.has(w);

/** "פלפל שחור", "בצל ירוק" ו"עוף טחון" לא סופרים, גם אם "פלפל", "בצל" ו"עוף" כן */
const UNCOUNTED = /^(?:בצל ירוק|עוף (?:מבושל|צלוי)|פלפל(?! (?:אדום|ירוק|צהוב|כתום)(?! חריף| מתוק| יבש))|\S+ (?:טחון|טחונה|יבש|יבשה))(?![א-ת])/;

/** מצרך ביחיד ובלי מספר הוא אחד: "ביצה", "בצל גדול קצוץ", "שורש סלרי", "ביצה להברשה". מילה לא מוכרת אחריו היא ספק */
export function isSingle({ unit: u, form }: UnitRead, after: string): boolean {
  if (u.kind !== 'count' || (form !== u.one && form !== u.oneOf) || UNCOUNTED.test(form + after)) return false;
  const next = after.match(/^\s+(ו?)([א-ת]+)/)?.[2];
  const partOf = u.manyOf !== u.many || u.one === 'מקל'; // "כרע עוף", "מקל קינמון"
  return !next || partOf || isAdjective(next) || (/^(?:ל[א-ת]{2}|או$)/.test(next) && next !== 'לפי');
}

/** היחידה בצורה שמתאימה לכמות, ואחריה שאר השורה. צורה שכבר מתאימה נשארת כמו שכתבו אותה */
export function inflect({ unit: u, form, typed = form }: UnitRead, after: string, qty: number): string {
  const already = qty > 1 ? [u.many, u.manyOf] : [u.one, u.oneOf];
  if (already.includes(form)) return typed + after;
  const next = after.match(/^\s+([א-ת]+)/)?.[1];
  const beforeName = !!next && !isAdjective(next);
  if (qty > 1) return (beforeName ? u.manyOf : u.many) + adjustAdjectives(after, TO_MANY);
  return (beforeName ? u.oneOf : u.one) + adjustAdjectives(after, TO_ONE);
}

/** מתאים את המילה הראשונה (ואת התארים שלה) לכמות. מילה לא מוכרת נשארת */
export function adjustUnit(text: string, qty: number): string {
  const u = readUnit(text);
  return u ? inflect(u, text.slice(u.form.length), qty) : text;
}

/* ---------- המרות ---------- */

const FAMILIES: Partial<Record<Kind, number>>[] = [
  { cup: 48, tbsp: 3, tsp: 1 },
  { kilo: 1000, gram: 1 },
  { liter: 1000, ml: 1 },
];

/** כמה to יש ב-from אחת (כוס = 16 כפות), או null כשאי אפשר להשוות (גרם לעומת כף) */
export function ratio(from: Kind, to: Kind): number | null {
  if (from === to) return from === 'pack' || from === 'count' ? null : 1;
  const family = FAMILIES.find((f) => f[from] && f[to]);
  return family ? family[from]! / family[to]! : null;
}

/** יחידות מידה, אריזות ומצרכים שסופרים: איך הם נקראים ביחיד, ברבים ולפני שם של מצרך */

/** pack: אריזה, שאפשר לקחת ממנה רבע. piece: ענף, שן, צרור. count: המצרך עצמו */
export type Kind = 'cup' | 'tbsp' | 'tsp' | 'kilo' | 'gram' | 'liter' | 'ml' | 'pack' | 'piece' | 'count';

export interface Unit {
  kind: Kind;
  one: string;
  many: string;
  /** לפני שם של מצרך: "קופסת טונה", "ענפי רוזמרין" */
  oneOf: string;
  manyOf: string;
  /** "ענף וחצי" או "2½ שוקיים" אף אחד לא מכין */
  whole?: boolean;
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
  unit('piece', 'פרוסה', 'פרוסות', 'פרוסת'),
  unit('piece', 'חתיכה', 'חתיכות', 'חתיכת'),
  unit('piece', 'יחידה', 'יחידות', 'יחידת'),
  unit('piece', 'צרור', 'צרורות'),
  unit('piece', 'חופן', 'חופנים', 'חופן', 'חופני'),
  { ...unit('piece', 'שן', 'שיניים', 'שן', 'שיני'), whole: true },
  unit('piece', 'ראש', 'ראשים', 'ראש', 'ראשי'),
  { ...unit('piece', 'ענף', 'ענפים', 'ענף', 'ענפי'), whole: true },
  { ...unit('piece', 'גבעול', 'גבעולים', 'גבעול', 'גבעולי'), whole: true },
  unit('piece', 'קלח', 'קלחים', 'קלח', 'קלחי'),

  unit('count', 'תפוח אדמה', 'תפוחי אדמה'),
  ...['תפו"א', 'תפוא'].map((w) => unit('count', w)),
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
  { ...unit('count', 'עלה', 'עלים', 'עלה', 'עלי'), whole: true },
  unit('count', 'מקל', 'מקלות'),
  unit('count', 'קובייה', 'קוביות', 'קוביית'),
  unit('count', 'פיתה', 'פיתות'),
  unit('count', 'לחמנייה', 'לחמניות'),
  unit('count', 'עוף', 'עופות'),
  unit('count', 'דג', 'דגים'),
  { ...unit('count', 'כרע', 'כרעיים', 'כרע', 'כרעי'), whole: true },
  { ...unit('count', 'שוק', 'שוקיים', 'שוק', 'שוקי'), whole: true },
  { ...unit('count', 'כנף', 'כנפיים', 'כנף', 'כנפי'), whole: true },
  { ...unit('count', 'שניצל', 'שניצלים'), whole: true },
  { ...unit('count', 'קציצה', 'קציצות'), whole: true },
  unit('count', 'אגס', 'אגסים'),
  unit('count', 'אפרסק', 'אפרסקים'),
  unit('count', 'רימון', 'רימונים'),
  unit('count', 'תמר', 'תמרים'),
  unit('count', 'פטרייה', 'פטריות'),
  unit('count', 'כרישה', 'כרישות'),
  ...['קולרבי', 'אבוקדו', 'מנגו'].map((w) => unit('count', w)),
  { ...unit('count', 'נתח', 'נתחים', 'נתח', 'נתחי'), whole: true },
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
  'גדול קטן קצוץ קלוף פרוס חתוך מגורר סחוט שלם בשל יבש אדום ירוק צהוב כתום סגול לבן שחור חריף מתוק חמוץ טחון כתוש מבושל רך שטוף מרוסק קפוא טרוף מלא גדוש שטוח שלוק עגול ארוך דק רחב קר חם מקולף מגולען מיובש מופשר צלוי מטוגן מפורק מעוך מסונן מומס מוקצף מיובש כבוש מעושן מלוח עדין אפוי שרוף חצוי קלוי מקורר סגור פתוח נקי מחוק';
/** "מגוררת" ו"מרוסקת", אבל "מתוקה" */
const feminine = (w: string) => soft(w) + (/^מ(?!תוק|לא|לוח|עוך|חוק)/.test(w) ? 'ת' : 'ה');
const TO_MANY = new Map([
  ...REGULAR.split(' ').flatMap((w): [string, string][] => [[w, `${soft(w)}ים`], [feminine(w), `${soft(w)}ות`]]),
  ['בינוני', 'בינוניים'], ['בינונית', 'בינוניות'],
  ['טרי', 'טריים'], ['טריה', 'טריות'], ['טרייה', 'טריות'],
  ['קשה', 'קשות'],
] as [string, string][]);
const TO_ONE = new Map([...TO_MANY].map(([one, many]) => [many, one]));

const isAdjective = (w: string) => TO_MANY.has(w) || TO_ONE.has(w);
export const areAdjectives = (text: string): boolean => text.trim().split(/\s+/).every((w) => isAdjective(w.replace(/^ו(?=[א-ת]{3})/, '')));

/**
 * מתאים את התארים שמיד אחרי השם: "בצל גדול קצוץ" ← "בצלים גדולים קצוצים".
 * null כשיש ביניהם מילה שאולי היא תואר ולא מוכרת, כי "בצלים מזוגג" גרוע מ"2 בצל מזוגג".
 */
function adjustAdjectives(after: string, table: Map<string, string>, strict: boolean): string | null {
  const m = after.match(/^((?:,?\s+מאוד)?,?\s+)(ו?)([א-ת]+)(?![א-ת])/);
  if (!m) return after;
  const [found, space, and, word] = m;
  if (!isAdjective(word)) return !strict || space.includes(',') || SAFE_AFTER.test(and + word) ? after : null;
  const rest = adjustAdjectives(after.slice(found.length), table, strict);
  return rest === null ? null : `${space}${and}${table.get(word) ?? word}${rest}`;
}
/** "ביצים להברשה", "גזרים בלי הקליפה", "בצלים או שאלוט": מכאן זה כבר לא תואר */
const SAFE_AFTER = /^(?:[לב][א-ת]{3,}|ל[א-ת]{0,2}|או|עם|בלי|ללא|לא|קצת|די|מידה|גודל|מספר|סוג)$/;

const FEMININE = /(?:[הת]|^שן|^כוס|^כף|^כרע|^שוק|^כנף)$/;
/** "שיני שום כתושות" ← "שן שום כתושה": התואר שאחרי השם שייך ליחידה רק כשברור שהוא לא של המצרך */
function adjustAfterName(u: Unit, after: string, many: boolean): string {
  const m = after.match(/^(\s+([א-ת]+)\s+)([א-ת]+)(?![א-ת])/);
  const next = m && (many ? TO_MANY : TO_ONE).get(m[3]);
  if (!next || /(?:ים|ות)$/.test(m[2])) return after;
  const ofUnit = !many || (FEMININE.test(m[3]) === FEMININE.test(u.one) && FEMININE.test(m[3]) !== FEMININE.test(m[2]));
  return ofUnit ? m[1] + next + after.slice(m[0].length) : after;
}

/** "פלפל שחור", "בצל ירוק" ו"עוף טחון" לא סופרים, גם אם "פלפל", "בצל" ו"עוף" כן */
const UNCOUNTED = /^(?:בצל ירוק|עוף (?:מבושל|צלוי)|פלפל(?! (?:אדום|ירוק|צהוב|כתום)(?! חריף| מתוק| יבש))|\S+ (?:טחון|טחונה|יבש|יבשה))(?![א-ת])/;

/** "כרע עוף", "מקל קינמון". אחרי "בצל" בא רק תואר */
const takesName = (u: Unit) => u.kind !== 'count' || u.manyOf !== u.many || u.one === 'מקל';

/** מצרך ביחיד ובלי מספר הוא אחד: "ביצה", "בצל גדול קצוץ", "שורש סלרי", "ביצה להברשה". מילה לא מוכרת אחריו היא ספק */
export function isSingle({ unit: u, form }: UnitRead, after: string): boolean {
  // "תפו"א" ו"אבוקדו" נכתבים אותו דבר ביחיד וברבים, ולכן לבדם הם לא "אחד"
  if (u.kind !== 'count' || u.one === u.many || (form !== u.one && form !== u.oneOf) || UNCOUNTED.test(form + after)) return false;
  const next = after.match(/^\s+(ו?)([א-ת]+)/)?.[2];
  return !next || takesName(u) || isAdjective(next) || (/^(?:ל[א-ת]{2}|או$)/.test(next) && next !== 'לפי');
}

/** שם של מצרך שסופרים ולא יותר: "בצל גדול", "שורש סלרי", "ביצה להברשה". לא "בצל קצוץ עם" */
export function isBareName(text: string): boolean {
  const u = readUnit(text);
  const words = u ? text.slice(u.form.length).trim().split(/\s+/).filter(Boolean) : [];
  if (u && takesName(u.unit)) words.shift();
  return u?.unit.kind === 'count' && words.every((w) => areAdjectives(w) || /^ל(?!פי$)[א-ת]{3,}$/.test(w));
}

/** היחידה בצורה שמתאימה לכמות, ואחריה שאר השורה. צורה שכבר מתאימה נשארת כמו שכתבו אותה */
export function inflect({ unit: u, form, typed = form }: UnitRead, after: string, qty: number): string {
  const already = qty > 1 ? [u.many, u.manyOf] : [u.one, u.oneOf];
  if (already.includes(form)) return typed + after;
  const many = qty > 1;
  const next = after.match(/^\s+([א-ת]+)/)?.[1];
  if (next && takesName(u) && !isAdjective(next) && !SAFE_AFTER.test(next)) return (many ? u.manyOf : u.oneOf) + adjustAfterName(u, after, many);
  const rest = adjustAdjectives(after, many ? TO_MANY : TO_ONE, u.kind === 'count');
  return rest === null ? typed + after : (many ? u.many : u.one) + rest;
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
  if (from === to) return ['pack', 'piece', 'count'].includes(from) ? null : 1;
  const family = FAMILIES.find((f) => f[from] && f[to]);
  return family ? family[from]! / family[to]! : null;
}

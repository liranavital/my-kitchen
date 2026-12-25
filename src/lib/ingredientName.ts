/**
 * חילוץ "שם המצרך" משורת מצרך: "3 כפות שמן זית" → יחידה "כפות", שם "שמן זית".
 * משמש לרשימת הקניות ולזיהוי המצרכים שמוזכרים בכל שלב.
 */
import { parseIngredient } from './scale';
import { normalize } from './normalize';
import { readUnit } from './units';

/** מידות שבאות בלי מספר */
const LOOSE_MEASURES = new Set(['קורט', 'קמצוץ', 'מעט', 'קצת', 'כמה']);
/** תחילת שם מצרך מורכב ("אבקת סוכר", "רסק עגבניות") – השם הוא שתי המילים */
export const COMPOUND_HEADS = new Set([
  'אבקת', 'גרידת', 'רסק', 'מיץ', 'ממרח', 'ציר', 'פירורי', 'רוטב', 'שמנת', 'גבינת', 'קרם', 'תמצית', 'סילאן',
  'ריבת', 'שורש', 'חזה', 'כרעי', 'שוקי', 'כנפי', 'מיכל', 'עלי', 'פרחי', 'גרגרי', 'פתיתי', 'אגוזי', 'שקדי', 'פרורי', 'נתחי', 'קוביות', 'פרוסות',
  'מי', 'מקל', 'מקלות', 'תפוחי', 'גבעולי', 'דפי', 'גרגירי', 'גריסי', 'קליפת', 'שעועית', 'פילה', 'סירופ', 'גרעיני', 'זרעי', 'כדורי', 'לב', 'לבבות', 'סוכר', 'קמח',
]);

/** מאכלים שמתחילים ב-ל', כדי ש"מתכון לחמניות" לא יהפוך ל"חמניות". "לפתיתים" ו"לבננות" הם פתיתים ובננות */
export const STARTS_WITH_LAMED = /^(?:לביב|לחמני|לחם|לחוח|לזני|לאפ|לטקס|לאטקס|לקט|לקרד|לימונ|לימון|ליים|לבב|לבנ(?![נא])|לבן|לאבנ|לפת(?!ית)|לשון|לוז|לואיז|ליקר|ליצ|לוף|לוביה|לולב)/;

/** מילים שמתארות את המצרך ואינן חלק מהשם שלו */
const DESCRIPTORS = new Set([
  'גדול', 'גדולה', 'גדולים', 'גדולות', 'קטן', 'קטנה', 'קטנים', 'קטנות', 'בינוני', 'בינונית', 'בינוניים', 'בינוניות',
  'קצוץ', 'קצוצה', 'קצוצים', 'קצוצות', 'מגורר', 'מגוררת', 'מגוררים', 'מגוררות', 'פרוס', 'פרוסים', 'קלוף', 'קלופה',
  'קלופים', 'קלופות', 'טרי', 'טרייה', 'טריים', 'טריות', 'בשל', 'בשלה', 'בשלים', 'בשלות', 'מאוד', 'שלם', 'שלמה', 'שלמים',
  'רך', 'רכה', 'רכים', 'מומס', 'מומסת', 'פושר', 'פושרים', 'רותח', 'רותחים', 'סחוט', 'סחוטה', 'מנופה', 'טרופה', 'טרופות',
  'פרוסות', 'פרוסה', 'חתוך', 'חתוכה', 'חתוכים', 'חתוכות', 'כתוש', 'כתושה', 'כתושים', 'כתושות', 'גרוס', 'גרוסה', 'דק', 'דקה', 'דקים', 'דקות',
  'שטוף', 'שטופה', 'שטופים', 'שטופות', 'מופשר', 'מופשרת', 'מופשרים', 'קר', 'קרה', 'קרים', 'קרות', 'חם', 'חמה', 'חמים', 'חמימים',
  'מסונן', 'מסוננת', 'מסוננים', 'סחוטים', 'מבושל', 'מבושלת', 'מבושלים', 'מבושלות', 'קלוי', 'קלויים', 'קלויות', 'פושרת', 'גדושה', 'גדושות',
  'מגולען', 'מגולענים', 'מגולענות', 'מפורק', 'מפוררת', 'מפורר', 'מנוקה', 'מנוקים', 'מוקצף', 'מוקצפת', 'רכות', 'שלמות', 'שלוק', 'שטוחה', 'שטוחות', 'מלאה', 'מלאות', 'מחוקה', 'מחוקות', 'שלוקים', 'מקולפים', 'מקולפות',
]);
/** אותו תואר, אבל בסופר זה מוצר אחר: בשר קצוץ, פפריקה חמה, שמרים טריים */
const PRODUCTS: [noun: RegExp, words: RegExp][] = [
  [/^(בשר|בקר|עוף|הודו|כבש|טלה|סלמון|דג)$/, /^(קצוץ|מבושל)$/],
  [/^פפריקה$/, /^חמה$/],
  [/^שמרים$/, /^טריים$/],
  [/^(חומוס|שעועית|עדשים|גרגרי)$/, /^מבושל/],
  [/^שקדים$/, /^(פרוסים|קלויים)$/],
  [/^עגבניות$/, /^מקולפות$/],
];
/** גם "וסחוט" ב"מגורר וסחוט" */
const isDescriptor = (w: string, noun: string) => {
  const word = DESCRIPTORS.has(w) ? w : w.replace(/^ו/, '');
  return DESCRIPTORS.has(word) && !PRODUCTS.some(([n, words]) => n.test(noun) && words.test(word));
};
/** מכאן והלאה זו הוראה ולא שם: "לפי הטעם", "לקישוט", "ל-8 חלקים" */
const INSTRUCTION = /^(לפי|לקישוט|להגשה|לטיגון|להברשה|להמרחה|לציפוי|לשימון|לקימוח|לרצועות|לקוביות|לטבעות|לחצאים|לרבעים|לפרוסות|לעיגולים|לגפרורים|לחתיכות|לפלחים|לריבועים|בטמפרטורת|בערך|או|לא)$|^ל[-־]?\d/;
export const isInstruction = (text: string): boolean => INSTRUCTION.test(text.split(' ')[0]);

/** "קצוץ דק", "מגוררות": תיאור של מה שכתוב לפני הפסיק, ולא עוד מצרך */
export const isDescription = (text: string): boolean => isDescriptor(text.split(' ')[0], '');

/** "קמח (כוסמין)" הוא סוג של קמח. "(חבילה)", "(או קפה)", "(לא חובה)" ו"(גדול)" הם הערות */
function variety(note: string): string {
  const words = note.trim().split(/\s+/);
  const isNote = !/^[א-ת\s]{2,25}$/.test(note) || words.length > 2 || /^(אפשר|אופציונלי|רצוי|עדיף|מומלץ|רשות|חובה|הרבה|מעט|קצת|בלי|ללא|עם)/.test(words[0]) || !!readUnit(note) || words.some((w) => isDescriptor(w, '') || INSTRUCTION.test(w));
  return isNote ? ' ' : ` (${words.join(' ')}) `;
}

/** תפו"א הם תפוחי אדמה, גם ברשימת הקניות וגם בשלבים */
const POTATO = /(?<![א-ת])תפו["'״׳”]{0,2}א(?![א-ת])/g;

export interface IngredientParts {
  qty: number | null;
  /** סוף טווח: ב-"2-3 עגבניות" קונים שלוש */
  qtyMax?: number;
  unit: string;
  name: string;
}

export function splitIngredient(line: string): IngredientParts {
  const p = parseIngredient(line);
  let rest = p.rest
    .slice(p.unit.length)
    .replace(/\((.*?)\)/g, (_, note: string) => variety(note))
    .replace(/^[\s\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200d]+/u, '') // "🧂 מלח"
    .replace(/^\s*=\s*\S+\s+\S+/, ' ') // "כוס = 200 גרם קמח"
    .split(/[,،+]/)[0] // מה שאחרי פסיק הוא בדרך כלל הוראת הכנה
    .replace(/\s+/g, ' ')
    .trim();
  const first = rest.split(' ')[0];
  // "קורט מלח", "מעט שמן" – מידה בלי מספר
  if (p.qty === null && LOOSE_MEASURES.has(first) && rest.includes(' ')) rest = rest.slice(first.length).trim();
  const words = rest.split(' ').filter((w, _, all) => w && !isDescriptor(w, all[0]));
  // "2 כוסות של קמח", "כף גדושה של פפריקה"
  if (words[0] === 'של' && words.length > 1) words.shift();
  const cut = words.findIndex((w) => INSTRUCTION.test(w));
  const name = (cut > 0 ? words.slice(0, cut) : words).join(' ');
  return { qty: p.single ? 1 : p.qty, qtyMax: p.qtyMax ?? undefined, unit: p.unit, name: (name || rest).replace(POTATO, 'תפוחי אדמה') };
}

/* ---------- האם המצרך מוזכר בשלב ---------- */

/** תחילת שם שלא עומדת לבד: "אבקת" יכולה להיות אבקת סוכר או אבקת אפייה. לידה הצורה שכן עומדת לבד ("הריבה") */
const CONSTRUCT = new Map([
  ['אבקת', ''], ['גרידת', 'גרידה'], ['ריבת', 'ריבה'], ['גבינת', 'גבינה'], ['פירורי', 'פירורים'], ['פרורי', 'פרורים'], ['כרעי', 'כרעיים'], ['שוקי', 'שוקיים'],
  ['כנפי', 'כנפיים'], ['עלי', ''], ['פרחי', 'פרחים'], ['גרגרי', 'גרגרים'], ['גרגירי', 'גרגירים'], ['גריסי', 'גריסים'], ['פתיתי', 'פתיתים'], ['אגוזי', 'אגוזים'], ['שקדי', 'שקדים'], ['נתחי', 'נתחים'], ['מי', ''],
  ['גרעיני', 'גרעינים'], ['זרעי', 'זרעים'], ['כדורי', ''], ['קוביות', ''], ['פרוסות', ''], ['תפוחי', 'תפוחים'],
]);
/** גם המילה השנייה לבדה היא המצרך: "הלימון" הוא מיץ הלימון ו"העוף" הוא כרעי העוף. אבל "לחם" הוא לא פירורי לחם, ו"סוכר" הוא לא אבקת סוכר */
const SECOND_ALONE = /^(?:(?:מיץ|גרידת|קליפת|תמצית|ממרח|סירופ|עלי|גרגרי|גרגירי|מקל|מקלות|גבעולי|שורש|פרחי|כדורי|פתיתי|קוביות(?! מרק)|פרוסות|חזה|כרעי|כרע|שוקי|כנפי|נתחי|נתח|פילה) |אבקת (?!סוכר|אפי+ה|מרק|חלב)|רוטב (?!עגבני|שום|פיצה|בשר)|גבינה (?!לבנה|צהובה|שמנת|קשה|רכה|מגוררת)|סוכר וניל)/;
/** איך עוד קוראים למצרך בשלבים: "הבשר" הוא הצלי, "הדגים" הם הסלמון, "החלבונים" באים מהביצים */
const OTHER_NAMES: [name: RegExp, word: string][] = [
  [/(?:^| )דג(?:ימ)?(?: |$)|^(?:פילה )?(?:סלמונ|דניס|לברק|אמנונ|בקלה|מושט)/, 'דג(?:ימ)?'],
  [/^(?:צלי|אסאדו|שריר|צלעות|אנטריקוט|כתפ|בקר|כבש|טלה|שפונדרה)(?: |$)/, 'בשר'],
  [/^(?:פרגיות|כרעימ|שוקימ|כנפימ|שניצלימ?)(?: |$)/, 'עופ'],
  [/^(?:אבקת|קובי(?:ת|ות)) מרק/, 'אבקת ה?מרק|קובי(?:ת|ות) ה?מרק'],
  [/^ביצ(?:ה|ימ)(?: |$)/, 'חלבונ(?:ימ)?|חלמונ(?:ימ)?'],
];

/** שמות שהמילה הראשונה שלהם היא גם משהו אחר: תפוח ותפוח אדמה, פלפל אדום ו"מלח ופלפל", מים ו"שמים בסיר", שמן ו"משמנים" */
const EXCEPTIONS: [name: RegExp, pattern: string][] = [
  [/^תפוח(ימ)?(?! אדמה)/, 'תפוח(?:ימ)?(?! ה?אדמה)'],
  [/^פלפל (שחור|לבנ|גרוס|אנגלי)/, 'פלפל(?! ה?(?:אדומ|ירוק|צהוב|כתומ|חריפ))'],
  [/^פלפל/, '(?<!מלח (?:\\| )?ו?ה?)פלפל(?:ימ)?(?! ה?(?:שחור|לבנ|גרוס|אנגלי))'],
  [/^מימ( |$)/, '(?<!ש|של)מימ'],
  [/^(שמנ|קמח)( |$)/, '$1|(?<!מ)$1ימ'],
  [/^אגוז מוסקט/, 'אגוז ה?מוסקט|מוסקט'],
];
/** "אבקת סוכר", "רסק עגבניות", "ציר עוף", "שמן שומשום": המילה השנייה היא חלק משם של מצרך אחר */
const PART_OF_OTHER = '(?:(?=ו)|(?<!(?<![א-ת])(?:[והבלמש]*(?:אבקת|רסק|פירורי|פרורי|תמצית|ריבת|ממרח|גרעיני|זרעי|חמאת)|ו?ה?(?:רוטב|ציר|מרק|סירופ)) ))';
/** "אבקת הפודינג" היא הפודינג עצמו */
const POWDER = /^(?:פודינג|קקאו|גלטינ|קינמונ)$/;
const PRESSED = /^(?:קוקוס|שומשומ|שקדימ|בוטנימ|תירס|תפוחימ|אורז|סויה|מצה)$/;
const PRESSED_INTO = '(?<!(?:שמנ|חלב|קמח|חומצ|קרמ) ה?)';

/** כמו normalize, ו"עגבנייה" כמו "עגבניה". פסיק ונקודה נשארים כ-|, כי "אבקת אפייה, סוכר" הם שני מצרכים */
export const spell = (text: string): string => normalize(text.replace(/[,.;:!?()]/g, ' | ')).replace(/([יו])\1/g, '$1').replace(/תפוא(?![א-ת])/g, 'תפוחי אדמה');

/** במה הסיומת של המילה יכולה להתחלף. | בסוף: גם בלי סיומת */
const SWAPS: Record<string, string> = { ה: 'ה|ת|ות|ימ', ות: 'ות|ה|ת|', ימ: 'ימ|ה|ת|ות|', '': 'ימ|ות|' };
/** המילה ביחיד וברבים, ולא כל מה שמתחיל כמוה: "שמן" הוא לא "שמנת", ו"חלב" הוא לא "חלבונים" */
function forms(word: string): string {
  const [, stem, ending] = word.length > 3 ? word.match(/^(.+?)(ות|ימ|ה)?$/)! : ['', word, undefined];
  return `${stem}(?:${SWAPS[ending ?? '']})`;
}
const special = (name: string): string | undefined => {
  const found = EXCEPTIONS.find(([re]) => re.test(name));
  return found && found[1].replaceAll('$1', name.split(' ')[0]);
};

/** מה מבדיל בין "מים רותחים" ל"מים קרים" ובין גבינה לבנה לצהובה. "קצוץ" ו"מגורר" לא מבדילים */
export function qualifiersOf(line: string): string[] {
  const p = parseIngredient(line);
  const words = p.rest.slice(p.unit.length).split(/[,،+(]/)[0].trim().split(/\s+/);
  const cut = words.findIndex((w, i) => i > 0 && INSTRUCTION.test(w));
  return words.slice(1, cut > 0 ? cut : undefined).filter((w) => /^(?:רותח|קר|פושר|חמ?)(?:ים|ות|ה|ם)?$/.test(w) || !isDescriptor(w, words[0]));
}

/** אותם שמות נבדקים מול כל שורה בספר, ולכן כל תבנית נבנית פעם אחת */
const patterns = new Map<string, (RegExp | null)[]>();

/** שלוש תבניות, מהמדויקת לכללית: השם המלא, המילה הראשונה, ודרך אחרת לומר אותו */
function patternsFor(name: string, qualifiers: string[]): (RegExp | null)[] {
  const key = [name, ...qualifiers].join('|');
  const known = patterns.get(key);
  if (known) return known;
  const typed = name.trim().replace(/^תפוח(?= אדמה)/, 'תפוחי').replace(/^(מיץ|גרידה|קליפה) (?:של |מ(?:חצי )?(?=לימון|ליים|תפוז|אשכולית))/, '$1 ');
  const words = spell(typed).replace(/[^א-תa-z0-9 ]/g, ' ').split(' ').filter((w) => w.length >= 2);
  const [first, second] = words;
  const head = typed.split(/\s+/)[0];
  // "הרוטב" הוא בדרך כלל מה שבסיר, ולא רוטב הסויה
  const alone = head === 'רוטב' && SECOND_ALONE.test(typed) ? '' : CONSTRUCT.get(head);
  let full = '';
  let main = '';
  if (second && alone !== undefined) {
    full = `${head === 'תפוחי' ? 'תפוחי?' : spell(head)} ה?${forms(second)}`;
    if (alone && second !== 'אדמה') main = special(spell(alone)) ?? spell(alone);
  } else if (first) main = special(words.join(' ')) ?? forms(first);
  const more = qualifiers.map(spell).filter((w) => /^[א-ת]{2,}$/.test(w)).map(forms);
  const other = [second && SECOND_ALONE.test(typed) && (special(second) ?? forms(second)), ...OTHER_NAMES.filter(([re]) => re.test(words.join(' '))).map(([, word]) => word)].filter(Boolean).join('|');
  const before = (word = '') => (POWDER.test(word) ? '' : PART_OF_OTHER) + (PRESSED.test(word) ? PRESSED_INTO : '');
  const build = (options: string, guard = '') => (options ? new RegExp(`${guard}(?<![א-ת])ו?(?:כש|ש)?[בכלמ]?ה?(?:${options})(?![א-ת])`, 'g') : null);
  const built = [build(full || (main && more.length ? `(?:${main}) ה?(?:${more.join('|')})` : '')), build(main, before(first)), build(other, before(second))];
  patterns.set(key, built);
  return built;
}

export interface Mention {
  start: number;
  end: number;
  /** 0: השם המלא ("אבקת סוכר", "מים קרים"). 1: המילה הראשונה ("המים"). 2: דרך אחרת ("הלימון" ולא "מיץ הלימון") */
  level: number;
}

/** איפה המצרך מוזכר בטקסט שעבר spell */
export const findMentions = (text: string, name: string, qualifiers: string[] = []): Mention[] =>
  patternsFor(name, qualifiers).flatMap((re, level) => (re ? [...text.matchAll(re)].map((m) => ({ start: m.index, end: m.index + m[0].length, level })) : []));

/** האם שם המצרך מוזכר בטקסט (עם אותיות שימוש: "והבצל", "בשמן") */
export const mentions = (text: string, name: string): boolean => {
  const spelled = spell(text);
  return patternsFor(name, []).some((re) => re !== null && spelled.search(re) >= 0);
};

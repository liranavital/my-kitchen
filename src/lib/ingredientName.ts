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
  'מי', 'מקל', 'מקלות', 'תפוחי', 'גבעולי', 'גרגירי', 'גריסי', 'קליפת', 'שעועית', 'פילה', 'סירופ', 'גרעיני', 'זרעי', 'כדורי', 'לב', 'לבבות', 'סוכר', 'קמח',
]);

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
  ['כנפי', 'כנפיים'], ['עלי', ''], ['פרחי', 'פרחים'], ['גרגרי', 'גרגרים'], ['גרגירי', 'גרגירים'], ['פתיתי', 'פתיתים'], ['אגוזי', 'אגוזים'], ['שקדי', 'שקדים'], ['נתחי', 'נתחים'], ['מי', ''],
  ['גרעיני', 'גרעינים'], ['זרעי', 'זרעים'], ['כדורי', 'כדורים'], ['תפוחי', 'תפוחים'],
]);
/** "כרעי עוף" הן גם "העוף" */
const MEAT_CUT = /^(חזה|כרעי|שוקי|כנפי|נתחי|פילה)$/;

/** שמות שהמילה הראשונה שלהם היא גם משהו אחר: תפוח ותפוח אדמה, פלפל אדום ו"מלח ופלפל" */
const EXCEPTIONS: [name: RegExp, pattern: string][] = [
  [/^תפוח(ימ)?(?! אדמה)/, 'תפוח(?:ימ)?(?! ה?אדמה)'],
  [/^פלפל (שחור|לבנ|גרוס|אנגלי)/, 'פלפל(?! ה?(?:אדומ|ירוק|צהוב|כתומ))'],
  [/^פלפל/, '(?<!מלח ו?ה?)פלפל(?:ימ)?(?! ה?(?:שחור|לבנ|גרוס|אנגלי))'],
];

/** כמו normalize, ו"עגבנייה" כמו "עגבניה" */
const spell = (text: string) => normalize(text).replace(/([יו])\1/g, '$1');

/** המילה ביחיד וברבים, ולא כל מה שמתחיל כמוה: "שמן" הוא לא "שמנת", ו"חלב" הוא לא "חלבונים" */
function forms(word: string): string {
  const [, stem, ending] = word.length > 3 ? word.match(/^(.+?)(ות|ימ|ה)?$/)! : ['', word, undefined];
  const endings = ending === 'ה' ? 'ה|ת|ות|ימ' : ending === 'ות' ? 'ות|ה|ת|' : ending === 'ימ' ? 'ימ|ה|ת|ות|' : 'ימ|ות|';
  return `${stem}(?:${endings})`;
}

/** אותם שמות נבדקים מול כל שורה בספר, ולכן כל תבנית נבנית פעם אחת */
const patterns = new Map<string, RegExp | null>();

function patternFor(name: string): RegExp | null {
  const known = patterns.get(name);
  if (known !== undefined) return known;
  const [first, second] = spell(name).replace(/[^א-תa-z0-9 ]/g, ' ').split(' ').filter((w) => w.length >= 2);
  const typed = name.trim().split(/\s+/)[0];
  const alone = CONSTRUCT.get(typed);
  const words =
    alone !== undefined && second
      ? [`${typed === 'תפוחי' ? 'תפוחי?' : spell(typed)} ה?${forms(second)}`, second !== 'אדמה' && alone && spell(alone), MEAT_CUT.test(typed) && forms(second)]
      : [first && (EXCEPTIONS.find(([re]) => re.test(spell(name)))?.[1] ?? forms(first)), MEAT_CUT.test(typed) && second && forms(second)];
  const options = words.filter(Boolean).join('|');
  const pattern = options ? new RegExp(`(?<![א-ת])ו?(?:כש|ש)?[בכלמ]?ה?(?:${options})(?![א-ת])`) : null;
  patterns.set(name, pattern);
  return pattern;
}

/** האם שם המצרך מוזכר בטקסט (עם אותיות שימוש: "והבצל", "בשמן") */
export const mentions = (text: string, name: string): boolean => patternFor(name)?.test(spell(text)) ?? false;

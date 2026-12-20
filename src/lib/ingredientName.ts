/**
 * חילוץ "שם המצרך" משורת מצרך: "3 כפות שמן זית" → יחידה "כפות", שם "שמן זית".
 * משמש לרשימת הקניות ולזיהוי המצרכים שמוזכרים בכל שלב.
 */
import { parseIngredient } from './scale';
import { normalize } from './search';

/** יחידות מידה וכלים, ביחיד וברבים. שם המצרך מתחיל אחריהן. */
export const UNITS = [
  'כוס', 'כוסות', 'כוסית', 'כף', 'כפות', 'כפית', 'כפיות', 'גרם', "גר'", 'ג', 'ק"ג', 'קג', 'קילו', 'מ"ל', 'מל', 'ליטר',
  'שן', 'שיני', 'חבילה', 'חבילת', 'חבילות', 'שקית', 'שקיות', 'קופסה', 'קופסת', 'קופסאות', 'פחית', 'פרוסה', 'פרוסות',
  'צרור', 'צרורות', 'חופן', 'קורט', 'קמצוץ', 'יחידה', 'יחידות', 'ענף', 'ענפי', 'חתיכה', 'חתיכות', 'מגש', 'סלסלה',
];
const UNIT_SET = new Set(UNITS);
/** מידות שבאות בלי מספר */
const LOOSE_MEASURES = new Set(['קורט', 'קמצוץ', 'חופן', 'צרור', 'מעט', 'קצת', 'כמה']);
/** תחילת שם מצרך מורכב ("אבקת סוכר", "רסק עגבניות") – השם הוא שתי המילים */
export const COMPOUND_HEADS = new Set(['אבקת', 'גרידת', 'רסק', 'מיץ', 'ממרח', 'ציר', 'פירורי', 'רוטב', 'שמנת', 'גבינת', 'קרם', 'תמצית', 'סילאן']);

/** מילים שמתארות את המצרך ואינן חלק מהשם שלו */
const DESCRIPTORS = new Set([
  'גדול', 'גדולה', 'גדולים', 'גדולות', 'קטן', 'קטנה', 'קטנים', 'קטנות', 'בינוני', 'בינונית', 'בינוניים', 'בינוניות',
  'קצוץ', 'קצוצה', 'קצוצים', 'קצוצות', 'מגורר', 'מגוררת', 'מגוררים', 'מגוררות', 'פרוס', 'פרוסים', 'קלוף', 'קלופה',
  'קלופים', 'קלופות', 'טרי', 'טרייה', 'טריים', 'טריות', 'בשל', 'בשלה', 'בשלים', 'בשלות', 'מאוד', 'שלם', 'שלמה', 'שלמים',
  'רך', 'רכה', 'רכים', 'מומס', 'מומסת', 'פושר', 'פושרים', 'רותח', 'רותחים', 'סחוט', 'סחוטה', 'מנופה', 'טרופה', 'טרופות',
  'פרוסות', 'פרוסה', 'חתוך', 'חתוכה', 'חתוכים', 'כתוש', 'כתושה', 'גרוס', 'גרוסה', 'קצוצה', 'דק', 'דקה', 'דקים', 'דקות',
]);

export interface IngredientParts {
  qty: number | null;
  unit: string;
  name: string;
}

export function splitIngredient(line: string): IngredientParts {
  const p = parseIngredient(line);
  let rest = p.rest
    .replace(/\(.*?\)/g, ' ') // הערות בסוגריים
    .split(/[,،]/)[0] // מה שאחרי פסיק הוא בדרך כלל הוראת הכנה
    .replace(/\s+/g, ' ')
    .trim();
  let unit = '';
  const first = rest.split(' ')[0];
  if (p.qty !== null && UNIT_SET.has(first)) {
    unit = first;
    rest = rest.slice(first.length).trim();
  } else if (p.qty === null && LOOSE_MEASURES.has(first) && rest.includes(' ')) {
    // "קורט מלח", "חופן פטרוזיליה" – מידה בלי מספר
    rest = rest.slice(first.length).trim();
  }
  const words = rest.split(' ').filter((w) => w && !DESCRIPTORS.has(w));
  // "לפי הטעם", "לקישוט" וכו' בסוף השורה
  const cut = words.findIndex((w) => /^(לפי|לקישוט|להגשה|לטיגון|להברשה|לציפוי|לשימון|לרצועות|לקוביות|לטבעות|לחצאים|לרבעים|לפרוסות)$/.test(w));
  const name = (cut > 0 ? words.slice(0, cut) : words).join(' ');
  return { qty: p.qty, unit, name: name || rest };
}

const PREFIX = '(?:^|\\s)(?:[והבלמשכ]{0,3})';

/** האם שם המצרך מוזכר בטקסט (עם אותיות שימוש: "והבצל", "בשמן") */
export function mentions(text: string, name: string): boolean {
  const t = ` ${normalize(text)} `;
  const words = normalize(name).split(' ').filter((w) => w.length >= 2);
  if (!words.length) return false;
  const key = words[0];
  // צורת רבים/יחיד בסיסית: עגבניה/עגבניות, ביצה/ביצים
  // (normalize כבר המיר אותיות סופיות: ים → ימ)
  const stem = key.length > 3 ? key.replace(/(ות|ימ|ה|ת)$/, '') : key;
  const re = new RegExp(`${PREFIX}${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  return re.test(t);
}

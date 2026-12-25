/**
 * רשימת קניות: הוספת מצרכים ממתכונים, איחוד כפילויות (אותו מצרך, ביחידות שאפשר לחבר) וחלוקה למחלקות בסופר.
 */
import { isInstruction, splitIngredient, type IngredientParts } from './ingredientName';
import { isHeaderLine, parseIngredient, writeAmount } from './scale';
import { normalize } from './search';
import { adjustUnit, ratio, readUnit } from './units';

export type AisleId = 'produce' | 'meat' | 'dairy' | 'pantry' | 'spices' | 'other';

export const AISLES: { id: AisleId; label: string; emoji: string }[] = [
  { id: 'produce', label: 'ירקות ופירות', emoji: '🥬' },
  { id: 'meat', label: 'בשר, עוף ודגים', emoji: '🍗' },
  { id: 'dairy', label: 'חלב וביצים', emoji: '🥚' },
  { id: 'pantry', label: 'אפייה ומזווה', emoji: '🌾' },
  { id: 'spices', label: 'תבלינים, שמנים ורטבים', emoji: '🧂' },
  { id: 'other', label: 'שונות', emoji: '🛒' },
];

/** סדר הכללים חשוב: הספציפי קודם ("פלפל שחור" לפני "פלפל") */
const AISLE_RULES: [AisleId, string[]][] = [
  // יוצאים מהכלל, שמילה אחרת בשם שלהם הייתה שולחת אותם למחלקה הלא נכונה
  ['spices', ['אגוז מוסקט', 'שום גבישי', 'אבקת שום', 'אבקת בצל']],
  ['pantry', ['חלב קוקוס', 'קרם קוקוס', 'ריבת', 'מי ורדים', 'מי זהר', 'רסק תפוחים', 'ביסקוויט', 'שקדים', 'שקדי', 'אגוז', 'דגני', 'אפונה יבשה', 'שעועית לבנה', 'שעועית אדומה', 'שעועית יבשה', 'חומוס', 'סירופ', 'תה', 'קפה', 'חיטה', 'גריסים', 'פריקה', 'עלי סיגר']],
  ['produce', ['שעועית ירוקה', 'אפונה', 'עלי גפן', 'ריחן', 'רימונ', 'פרחי']],
  ['dairy', ['שמנת', 'שמנת חמוצה']],
  ['spices', ['פלפל שחור', 'פלפל לבן', 'פלפל חריף יבש', 'מלח', 'פפריקה', 'כמון', 'כורכום', 'קינמון', 'הל', 'זעתר', 'אורגנו', 'בהרט', 'ציפורן', 'אגוז מוסקט', 'שמן', 'חומץ', 'רסק', 'ציר', 'אבקת מרק', 'סילאן', 'טחינה', 'סויה', 'חרדל', 'מיונז', 'קטשופ', 'ממרח', 'רוטב', 'סחוג', 'הריסה', 'עלי דפנה']],
  ['dairy', ['ביצ', 'חלמונ', 'חלבונ', 'חלב', 'חמאה', 'גבינ', 'שמנת', 'יוגורט', 'לבנה', 'קוטג', 'מסקרפונה', 'ריקוטה', 'פרמזן', 'מוצרלה']],
  ['meat', ['עוף', 'בשר', 'כרעיים', 'כרע', 'שוקיים', 'כנפיים', 'חזה', 'פרגיות', 'שניצל', 'טחון', 'הודו', 'כבד', 'צלי', 'אסאדו', 'נקניק', 'דג', 'סלמון', 'טונה', 'אמנון', 'בקלה', 'מוסר']],
  ['pantry', ['קמח', 'סוכר', 'שמרים', 'אורז', 'פסטה', 'ספגטי', 'אטריות', 'קוסקוס', 'בורגול', 'פתיתים', 'קינואה', 'עדשים', 'חומוס', 'שעועית', 'קקאו', 'שוקולד', 'אבקת אפייה', 'סודה לשתייה', 'וניל', 'פירורי לחם', 'פנקו', 'שיבולת', 'קורנפלור', 'ריבה', 'דבש', 'שומשום', 'פרג', 'אגוז', 'שקדים', 'צימוקים', 'תמרים', 'קוקוס', 'ביסקוויט', 'פודינג', 'ג\'לטין', 'מצה', 'לחם', 'פיתה', 'בצק']],
  ['produce', ['עגבני', 'מלפפונ', 'בצל', 'שום', 'פלפל', 'גזר', 'תפוח', 'תפוחי אדמה', 'בטטה', 'לימונ', 'תפוז', 'קישוא', 'חציל', 'סלרי', 'פטרוזיליה', 'שמיר', 'כוסברה', 'נענע', 'בזיליקום', 'חסה', 'כרוב', 'כרובית', 'ברוקולי', 'פטריות', 'אבוקדו', 'בננ', 'תות', 'ענבים', 'אפרסק', 'אגס', 'מנגו', 'דלעת', 'סלק', 'קולרבי', 'צנונית', 'תרד', 'ג\'ינג\'ר', 'ירק', 'פירות', 'שורש']],
];

export function aisleOf(name: string): AisleId {
  const n = ` ${normalize(name)} `;
  for (const [aisle, keys] of AISLE_RULES) {
    if (keys.some((k) => new RegExp(`\\s[וה]?${normalize(k)}`).test(n))) return aisle;
  }
  return 'other';
}

export interface ShoppingItem {
  id: string;
  name: string;
  unit: string;
  qty: number | null;
  /** כשאין כמות מספרית – הטקסט המקורי ("מלח לפי הטעם") */
  note?: string;
  aisle: AisleId;
  checked: boolean;
  /** שמות המתכונים שתרמו את המצרך */
  from: string[];
}

/** מים מהברז וקרח לא קונים */
const NOT_BOUGHT = /^(מימ|קרח)( |$)/;

/** שורת מצרכים שיש מה לקנות בה: לא כותרת, לא מים. כל שורה כזו באמת נכנסת לרשימה */
export function isBuyable(line: string): boolean {
  const { name } = splitIngredient(line);
  return /[א-תa-z]/i.test(name) && !isHeaderLine(line) && !NOT_BOUGHT.test(normalize(name));
}

/** "4 ביצים + 2 חלמונים" הם שני מצרכים. "3 כפות שמן + 2 כפות לטיגון" הם אותו שמן */
function toBuy(line: string): IngredientParts[] {
  const main = splitIngredient(line);
  const extras = parseIngredient(line)
    .rest.split(/\s\+\s/)
    .slice(1)
    .map(splitIngredient)
    .filter((p) => p.qty !== null && p.name)
    .map((p) => (isInstruction(p.name) ? { ...p, name: main.name } : p));
  return [main, ...extras];
}

/** "ביצים"="ביצה", "עגבניה"="עגבנייה" */
const nameKey = (name: string) => normalize(adjustUnit(name, 1)).replace(/([יו])\1/g, '$1');

/** כמה to יש ב-from אחת: "כוסות" ו"כוס" הן 1, קילו הוא 1000 גרם. null כשאי אפשר לחבר (גרם וכף) */
function unitRatio(from: string, to: string): number | null {
  const [a, b] = [readUnit(from)?.unit, readUnit(to)?.unit];
  if (!a || !b) return normalize(from) === normalize(to) ? 1 : null;
  return ratio(a.kind, b.kind) ?? (a.many === b.many ? 1 : null);
}

/** מוסיף כמות לפריט שכבר ברשימה, ביחידה הגדולה מבין השתיים. false כשהן לא מתחברות */
function addAmount(item: ShoppingItem, qty: number | null, unit: string): boolean {
  if (qty === null) return true; // "מלח לפי הטעם" כשכבר יש כפית מלח ברשימה
  const r = item.qty === null ? 0 : unitRatio(unit, item.unit);
  if (r === null) return false;
  if (item.qty !== null && r <= 1) item.qty += qty * r;
  else Object.assign(item, { qty: qty + (item.qty === null ? 0 : item.qty / r), unit });
  return true;
}

let counter = 0;
const makeId = () => `s${Date.now().toString(36)}${(counter++).toString(36)}`;

/** מוסיף שורות מצרכים (כבר מחושבות לפי מנות) לרשימה, ומאחד עם מה שכבר קיים. added: כמה שורות באמת נכנסו */
export function mergeLines(list: ShoppingItem[], lines: string[], recipeTitle?: string): { list: ShoppingItem[]; added: number } {
  const result = list.map((i) => ({ ...i, from: [...i.from] }));
  const buyable = lines.filter(isBuyable);
  for (const line of buyable)
    for (const { qty: from, qtyMax, unit, name } of toBuy(line)) {
      const qty = qtyMax ?? from;
      const existing = result.find((i) => !i.checked && nameKey(i.name) === nameKey(name) && addAmount(i, qty, unit));
      if (existing) {
        if (recipeTitle && !existing.from.includes(recipeTitle)) existing.from.push(recipeTitle);
        continue;
      }
      result.push({
        id: makeId(),
        name,
        unit,
        qty,
        note: qty === null && line.trim() !== name ? line.trim() : undefined,
        aisle: aisleOf(name),
        checked: false,
        from: recipeTitle ? [recipeTitle] : [],
      });
    }
  return { list: result, added: buyable.length };
}

export const addToList = (list: ShoppingItem[], lines: string[], recipeTitle?: string): ShoppingItem[] => mergeLines(list, lines, recipeTitle).list;

/** הרשימה כפי שנשמרה בטלפון. פריט פגום מתוקן, ולא מפיל את המסך */
export function reviveList(saved: string | null): ShoppingItem[] {
  try {
    const list: unknown = JSON.parse(saved ?? '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((i): i is Partial<ShoppingItem> & { name: string } => typeof i?.name === 'string' && !!i.name.trim())
      .map((i) => ({
        id: typeof i.id === 'string' ? i.id : makeId(),
        name: i.name,
        unit: typeof i.unit === 'string' ? i.unit : '',
        qty: typeof i.qty === 'number' && Number.isFinite(i.qty) ? i.qty : null,
        note: typeof i.note === 'string' ? i.note : undefined,
        aisle: AISLES.some((a) => a.id === i.aisle) ? i.aisle! : aisleOf(i.name),
        checked: i.checked === true,
        from: Array.isArray(i.from) ? i.from.filter((f) => typeof f === 'string') : [],
      }));
  } catch {
    return [];
  }
}

/** הוספה ידנית של פריט ("2 קרטוני חלב") */
export function addManual(list: ShoppingItem[], text: string): ShoppingItem[] {
  return addToList(list, [text]);
}

export const itemLabel = ({ qty, unit, name, note }: ShoppingItem): string => (qty === null ? (note ?? name) : writeAmount(qty, unit, name));

export function groupByAisle(list: ShoppingItem[]) {
  return AISLES.map((a) => ({
    ...a,
    items: list
      .filter((i) => i.aisle === a.id)
      .sort((x, y) => x.name.localeCompare(y.name, 'he')),
  })).filter((g) => g.items.length > 0);
}

export function shoppingShareText(list: ShoppingItem[]): string {
  const lines = ['🛒 *רשימת קניות – המטבח של אמא*', ''];
  for (const g of groupByAisle(list.filter((i) => !i.checked))) {
    lines.push(`*${g.emoji} ${g.label}*`);
    g.items.forEach((i) => lines.push(`☐ ${itemLabel(i)}`));
    lines.push('');
  }
  return lines.join('\n').trim();
}

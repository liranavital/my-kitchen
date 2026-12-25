/**
 * רשימת קניות: הוספת מצרכים ממתכונים, איחוד כפילויות (אותו מצרך, ביחידות שאפשר לחבר) וחלוקה למחלקות בסופר.
 */
import { isDescription, isInstruction, splitIngredient, STARTS_WITH_LAMED, type IngredientParts } from './ingredientName';
import { cupsToBuy } from './measure';
import { isSpiceName } from './pantry';
import { isHeaderLine, parseIngredient, writeAmount } from './scale';
import { normalize } from './normalize';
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
  ['pantry', ['עגבניות מרוסקות', 'עגבניות קלופות', 'עגבניות משומרות', 'שימורי', 'חלב קוקוס', 'קרם קוקוס', 'ריבת', 'מי ורדים', 'מי זהר', 'רסק תפוחים', 'ביסקוויט', 'שקדים', 'שקדי', 'אגוז', 'דגני', 'אפונה יבשה', 'שעועית לבנה', 'שעועית אדומה', 'שעועית יבשה', 'חומוס', 'סירופ', 'תה', 'קפה', 'חיטה', 'גריס', 'פריקה', 'עלי סיגר']],
  ['produce', ['שעועית ירוקה', 'אפונה', 'עלי גפן', 'ריחן', 'רימונ', 'פרחי']],
  ['dairy', ['שמנת', 'שמנת חמוצה']],
  ['spices', ['פלפל שחור', 'פלפל לבן', 'פלפל חריף יבש', 'מלח', 'פפריקה', 'כמון', 'כורכום', 'קינמון', 'הל', 'זעתר', 'אורגנו', 'בהרט', 'ציפורן', 'אגוז מוסקט', 'שמן', 'חומץ', 'רסק', 'ציר', 'אבקת מרק', 'סילאן', 'טחינה', 'סויה', 'חרדל', 'מיונז', 'קטשופ', 'ממרח', 'רוטב', 'סחוג', 'הריסה', 'עלי דפנה']],
  ['dairy', ['ביצ', 'חלמונ', 'חלבונ', 'חלב', 'חמאה', 'מרגרינה', 'גבינ', 'שמנת', 'יוגורט', 'לבנה', 'קוטג', 'מסקרפונה', 'ריקוטה', 'פרמזן', 'מוצרלה']],
  ['meat', ['עוף', 'בשר', 'כרעיים', 'כרע', 'שוקיים', 'כנפיים', 'חזה', 'פרגיות', 'שניצל', 'הודו', 'כבד', 'צלי', 'אסאדו', 'נקניק', 'דג', 'סלמון', 'טונה', 'אמנון', 'בקלה', 'מוסר']],
  ['pantry', ['קמח', 'סוכר', 'שמרים', 'אורז', 'פסטה', 'ספגטי', 'אטריות', 'קוסקוס', 'בורגול', 'פתיתים', 'קינואה', 'עדשים', 'חומוס', 'שעועית', 'קקאו', 'שוקולד', 'אבקת אפייה', 'סודה לשתייה', 'וניל', 'פירורי לחם', 'פנקו', 'שיבולת', 'קורנפלור', 'ריבה', 'דבש', 'שומשום', 'פרג', 'אגוז', 'שקדים', 'צימוקים', 'תמרים', 'קוקוס', 'ביסקוויט', 'פודינג', 'ג\'לטין', 'מצה', 'לחם', 'פיתה', 'בצק', 'זיתימ', 'בוטנ', 'מצות', 'לוביה', 'יינ']],
  ['produce', ['עגבני', 'מלפפונ', 'בצל', 'שום', 'פלפל', 'גזר', 'תפוח', 'תפוחי אדמה', 'בטטה', 'לימונ', 'תפוז', 'קישוא', 'חציל', 'סלרי', 'פטרוזיליה', 'שמיר', 'כוסברה', 'נענע', 'בזיליקום', 'חסה', 'כרוב', 'כרובית', 'ברוקולי', 'פטריות', 'אבוקדו', 'בננ', 'תות', 'ענבים', 'אפרסק', 'אגס', 'מנגו', 'דלעת', 'סלק', 'קולרבי', 'צנונית', 'תרד', 'ג\'ינג\'ר', 'ירק', 'פירות', 'שורש', 'כרישה', 'רוזמרין', 'טימין', 'תימין', 'עירית', 'מרווה']],
];

export function aisleOf(name: string): AisleId {
  const n = ` ${normalize(name)} `;
  // "חצי קילו טחון" הוא בשר, אבל "קוקוס טחון" ו"שקדים טחונים" לא
  if (/^ ה?טחונ? /.test(n)) return 'meat';
  return PATTERNS.find(([, words]) => words.test(n))?.[0] ?? 'other';
}

interface Amount {
  unit: string;
  qty: number | null;
}

export interface ShoppingItem extends Amount {
  id: string;
  name: string;
  /** כשאין כמות מספרית – הטקסט המקורי ("מלח לפי הטעם") */
  note?: string;
  aisle: AisleId;
  checked: boolean;
  /** שמות המתכונים שתרמו את המצרך */
  from: string[];
  /** כמה תרם כל מתכון. כשמספר המנות שלו משתנה, הכמות שלו מתחלפת ולא מצטברת */
  parts?: Record<string, Amount>;
}

/** מים מהברז וקרח לא קונים */
const NOT_BOUGHT = /^(מימ|קרח)( |$)/;

const PATTERNS = AISLE_RULES.map(([aisle, keys]) => [aisle, new RegExp(`\\s[וה]?(?:${keys.map(normalize).join('|')})`)] as const);
const FOOD = new RegExp(`^ה?(?:${AISLE_RULES.flatMap(([, keys]) => keys.map(normalize)).join('|')})`);
const isFood = (text: string): boolean => FOOD.test(normalize(splitIngredient(text).name));

const GOES_ON = new RegExp(
  '^(?:(?:או|עמ|בלי|ללא|לא|כולל|רק|רצוי|עדיפ|אפשר|מומלצ|דל|ה?כו?ל)(?= |$)|' +
    '(?:טחונ|אדומ|ירוק|צהוב|סגול|כתומ|שחור|חריפ|מתוק|קפוא|גס|רז)(?:ה|ות|ימ)?(?= |$)|לבנ(?:ה|ות|ימ)?$|' +
    '(?:קצת |מעט )?מ?כל אחד|[\\d.,]+ ?%(?: שומנ)?$|[\\d½¼¾.,]+ (?:גליל|נתח|יחיד|חתיכ|מארז|סוגימ)[א-ת]*$)',
);
/** "בלי עור", "רצוי טרי", "לבנה", "5% שומן", "4 נתחים": ממשיך את מה שלפני הפסיק, ולא עוד דבר לקנות */
const goesOn = (part: string) => GOES_ON.test(normalize(part)) || isDescription(part) || (/^ל/.test(part) && !STARTS_WITH_LAMED.test(part));

/**
 * "עגבניות, מלפפונים, בצל סגול" הם שלושה דברים, ו"עגבניות, קלופות" הן דבר אחד.
 * loose: היא כתבה את זה ברשימה בעצמה. שם פסיק מפריד, גם בין דברים שאנחנו לא מכירים.
 */
function separate(line: string, loose: boolean): string[] {
  const [first, ...rest] = line.replace(/\(.*?\)/g, (note) => note.replace(/[,،+]/g, ' ')).split(/\s*[,،](?!\d)\s*|[,،]\s+|\s*\+\s+/);
  const parts = rest.flatMap((part) => {
    // "חלב, לחם וביצים"
    const both = part.split(/\s+ו(?=[א-ת]{2})/);
    return both.length > 1 && both.every(isFood) ? both : [part];
  });
  const list = parts.filter(isFood).length > 1;
  const found = [first];
  for (const p of parts.filter(Boolean)) {
    const known = loose || isFood(p) || (list && p.split(' ').length <= 4);
    if (known && !goesOn(p) && !(!loose && / או /.test(p)) && !isInstruction(splitIngredient(p).name)) found.push(p);
    else found[found.length - 1] += `, ${p}`; // תיאור נשאר ליד מה שהוא מתאר. שום מילה שלה לא נעלמת
  }
  return found;
}

interface ToBuy extends IngredientParts {
  /** מה שכתוב על המצרך הזה בלבד */
  text: string;
}

/** מה קונים לפי שורה אחת. "4 ביצים + 2 חלמונים" הם שני מצרכים. "3 כפות שמן + 2 כפות לטיגון" הם אותו שמן */
function toBuy(line: string, loose = false): ToBuy[] {
  if (isHeaderLine(line)) return [];
  const [first, ...others] = separate(line, loose);
  const main = splitIngredient(others.length > 0 && !line.includes('+') ? first : line);
  const more = [
    ...others,
    ...parseIngredient(line).rest.split(/\s\+\s/).slice(1).filter((p) => isInstruction(splitIngredient(p).name)),
  ].map((text) => ({ ...splitIngredient(text), text }));
  return [{ ...main, text: more.length > 0 ? first : line }, ...more.map((p) => (isInstruction(p.name) ? { ...p, name: main.name } : p))].filter(
    ({ name }) => /[א-תa-z]/i.test(name) && !NOT_BOUGHT.test(normalize(name)),
  );
}

/** שורת מצרכים שיש מה לקנות בה: לא כותרת, לא מים. כל שורה כזו באמת נכנסת לרשימה */
export const isBuyable = (line: string): boolean => toBuy(line).length > 0;

/** "ביצים"="ביצה", "עגבניה"="עגבנייה" */
const nameKey = (name: string) => normalize(adjustUnit(name, 1)).replace(/([יו])\1/g, '$1');

/** כמה to יש ב-from אחת: "כוסות" ו"כוס" הן 1, קילו הוא 1000 גרם. null כשאי אפשר לחבר (גרם וכף) */
function unitRatio(from: string, to: string): number | null {
  const [a, b] = [readUnit(from)?.unit, readUnit(to)?.unit];
  if (!a || !b) return normalize(from) === normalize(to) ? 1 : null;
  return ratio(a.kind, b.kind) ?? (a.many === b.many ? 1 : null);
}

const HERBS = /^(פטרוזיליה|כוסברה|שמיר|נענע|בזיליקום|ריחן|עירית|רוזמרין|טימין|תימין|מרווה|עשבי)(?![א-ת])/;

/** כמות של בישול, שלא קונים לפיה: "2 כפות חרדל", "¼ כוס פטרוזיליה", "קורט מלח" */
function isJustName({ qty, unit, name }: Pick<ShoppingItem, 'qty' | 'unit' | 'name'>): boolean {
  if (qty === null) return true;
  const u = readUnit(unit)?.unit;
  return u?.kind === 'tbsp' || u?.kind === 'tsp' || u?.one === 'חופן' || (u?.kind === 'cup' && qty < 1 && (HERBS.test(name) || isSpiceName(name)));
}

/** מוסיף כמות לפריט שכבר ברשימה, ביחידה הגדולה מבין השתיים. false כשהן לא מתחברות (200 גרם וחבילה) */
function addAmount(item: Amount & { name: string }, qty: number | null, unit: string): boolean {
  if (qty === null) return true; // "מלח לפי הטעם" כשכבר יש כפית מלח ברשימה
  const r = item.qty === null ? null : unitRatio(unit, item.unit);
  if (item.qty !== null && r !== null) {
    if (r <= 1) item.qty += qty * r;
    else Object.assign(item, { qty: qty + item.qty / r, unit });
    return true;
  }
  // "חמאה" ו"200 גרם חמאה" הם קנייה אחת
  if (isJustName(item)) Object.assign(item, { qty, unit });
  else return isJustName({ qty, unit, name: item.name });
  return true;
}

let counter = 0;
const makeId = () => `s${Date.now().toString(36)}${(counter++).toString(36)}`;

/** מוסיף שורות מצרכים (כבר מחושבות לפי מנות) לרשימה, ומאחד עם מה שכבר קיים. added: כמה שורות באמת נכנסו */
export function mergeLines(list: ShoppingItem[], lines: string[], recipeTitle?: string): { list: ShoppingItem[]; added: number } {
  const result = list.map((i) => ({ ...i, from: [...i.from], parts: { ...i.parts } }));
  /** זוכר כמה מהכמות הגיע מהמתכון הזה */
  const remember = (item: ShoppingItem & { parts: Record<string, Amount> }, qty: number | null, unit: string) => {
    if (!recipeTitle || qty === null) return;
    const part = { ...(item.parts[recipeTitle] ?? { qty: null, unit: '' }), name: item.name };
    addAmount(part, qty, unit);
    item.parts[recipeTitle] = { qty: part.qty, unit: part.unit };
  };
  const buyable = lines.filter(isBuyable);
  for (const line of buyable)
    for (const { qty: from, qtyMax, unit, name, text } of toBuy(line, !recipeTitle)) {
      const qty = qtyMax ?? from;
      const existing = result.find((i) => !i.checked && nameKey(i.name) === nameKey(name) && addAmount(i, qty, unit));
      if (existing) {
        if (recipeTitle && !existing.from.includes(recipeTitle)) existing.from.push(recipeTitle);
        remember(existing, qty, unit);
        continue;
      }
      const item = {
        id: makeId(),
        name,
        unit,
        qty,
        // מה שהיא כתבה בעצמה נשאר כמו שכתבה. ממתכון קונים "פטרוזיליה", לא "פטרוזיליה קצוצה לקישוט"
        note: !recipeTitle && qty === null && text.trim() !== name ? text.trim() : undefined,
        aisle: aisleOf(name),
        checked: false,
        from: recipeTitle ? [recipeTitle] : [],
        parts: {},
      };
      remember(item, qty, unit);
      result.push(item);
    }
  return { list: result, added: buyable.length };
}

const isFrom = (i: ShoppingItem, recipeTitle: string, key: string) => !i.checked && i.from.includes(recipeTitle) && nameKey(i.name) === key;

/** המתכון הזה כבר תרם את המצרך לרשימה. הוספה שנייה הייתה מכפילה את הכמות */
export const isListed = (list: ShoppingItem[], line: string, recipeTitle: string): boolean =>
  toBuy(line).some(({ name }) => list.some((i) => isFrom(i, recipeTitle, nameKey(name))));

/**
 * מצרכים שהמתכון כבר תרם לרשימה, אבל בכמות אחרת: היא הכפילה את המנות אחרי שהוסיפה אותו.
 * lines: כל המצרכים של המתכון, כי אותו מצרך יכול להופיע בו פעמיים.
 */
function changedKeys(list: ShoppingItem[], lines: string[], recipeTitle: string): Set<string> {
  const needed = mergeLines([], lines, recipeTitle).list;
  return new Set(
    list.flatMap((i) => {
      const key = nameKey(i.name);
      const part = i.parts?.[recipeTitle];
      const now = needed.filter((n) => nameKey(n.name) === key);
      if (!isFrom(i, recipeTitle, key) || !part?.qty || now.length !== 1 || now[0].qty === null || isJustName(now[0])) return [];
      const r = unitRatio(part.unit, now[0].unit);
      return r !== null && Math.abs((part.qty * r) / now[0].qty - 1) > 0.01 ? [key] : [];
    }),
  );
}

export const isAmountChanged = (list: ShoppingItem[], line: string, lines: string[], recipeTitle: string): boolean => {
  const changed = changedKeys(list, lines, recipeTitle);
  return toBuy(line).some(({ name }) => changed.has(nameKey(name)));
};

/** מוריד מהרשימה את מה שהמתכון תרם קודם, ומשאיר את מה שהגיע ממתכונים אחרים */
function withoutPart(item: ShoppingItem, recipeTitle: string): ShoppingItem {
  const { [recipeTitle]: part, ...parts } = item.parts ?? {};
  const r = part?.qty ? unitRatio(part.unit, item.unit) : null;
  if (r === null || item.qty === null) return item;
  const left = item.qty - part!.qty! * r;
  return { ...item, parts, ...(left > 0.001 ? { qty: left } : { qty: null, unit: '' }) };
}

/** מוסיף לרשימה מתוך מתכון את מה שבחרה (picked). מה שכבר נוסף ממנו בכמות אחרת מתעדכן */
export function addFromRecipe(list: ShoppingItem[], picked: string[], lines: string[], recipeTitle: string): ShoppingItem[] {
  const changed = changedKeys(list, lines, recipeTitle);
  const again = new Set(picked.flatMap((line) => toBuy(line)).map(({ name }) => nameKey(name)).filter((key) => changed.has(key)));
  return addToList(list.map((i) => (again.has(nameKey(i.name)) && isFrom(i, recipeTitle, nameKey(i.name)) ? withoutPart(i, recipeTitle) : i)), picked, recipeTitle);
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
        parts: Object.fromEntries(Object.entries(i.parts ?? {}).filter(([, p]) => typeof p?.unit === 'string' && Number.isFinite(p.qty))),
      }));
  } catch {
    return [];
  }
}

/** הוספה ידנית של פריט ("2 קרטוני חלב") */
export function addManual(list: ShoppingItem[], text: string): ShoppingItem[] {
  return addToList(list, [text]);
}

/** מה כתוב ברשימה: מה קונים, ולא כמה שמים בסיר. דברים שסופרים קונים שלמים */
export function itemLabel(item: ShoppingItem): string {
  const { qty, unit, name, note } = item;
  if (qty === null) return note && !/^(קורט|קמצוץ|מעט|קצת)\s/.test(note) ? note : name;
  if (isJustName(item)) return name;
  const kind = readUnit(unit)?.unit.kind ?? 'count';
  // בסופר ובקצביה אומרים קילו ולא "1,200 גרם"
  if (kind === 'gram' && qty >= 1000) return writeAmount(qty / 1000, 'ק"ג', name);
  return writeAmount(kind === 'cup' ? cupsToBuy(qty) : ['count', 'piece', 'pack'].includes(kind) ? Math.ceil(qty - 0.05) : qty, unit, name);
}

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

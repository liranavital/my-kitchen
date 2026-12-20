/**
 * "הדבקה חכמה": מקבל טקסט חופשי של מתכון (למשל הודעת WhatsApp) ומפצל אותו
 * לשם, מצרכים, שלבי הכנה, הערות, מספר מנות וזמן.
 */
import { parseIngredient } from './scale';

export interface ParsedRecipeText {
  title: string;
  ingredients: string[];
  steps: string[];
  notes: string;
  servings?: number;
  minutes?: number;
}

type Section = 'none' | 'ingredients' | 'steps' | 'notes';

const INGREDIENT_HEADINGS = /^(מצרכים|המצרכים|רכיבים|הרכיבים|חומרים|החומרים|מה צריך|מה צריך\?|צריך|קניות)/;
const STEP_HEADINGS = /^(אופן ההכנה|אופן הכנה|הוראות הכנה|הוראות|ההכנה|הכנה|שלבי הכנה|שלבים|איך מכינים|דרך ההכנה)/;
const NOTE_HEADINGS = /^(הערות|הערה|טיפים|טיפ|טיפ של אמא|סוד|הסוד|סודות|חשוב)/;

const HEB = 'א-ת';

/** מסיר תבליטים, מספור, אימוג'י וכוכביות של WhatsApp מתחילת שורה */
export function cleanLine(line: string): string {
  return line
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/^\s*\[[^\]]*\]\s*[^:]{1,40}:\s+/, '') // "[12:30, 1/1/2024] אמא: ..."
    .replace(/^[\s\p{Extended_Pictographic}\uFE0F\u200d•·▪◦●○■□✓✔☐☑*\->–—_~]+/u, '')
    .replace(/^\(?\d{1,2}\s*[.)](?!\d)\s*/, '')
    .replace(/^שלב\s*\d+\s*[:.)-]?\s*/, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function headingMatch(line: string, re: RegExp): string | null {
  const plain = line.replace(/[:：\-–]+\s*$/, '').trim();
  const m = plain.match(re);
  if (!m) return null;
  // כותרת אמיתית היא קצרה. אם יש המשך אחרי נקודתיים – מחזירים אותו כתוכן.
  const afterColon = line.includes(':') ? line.slice(line.indexOf(':') + 1).trim() : '';
  if (afterColon) return afterColon;
  if (plain.length > m[0].length + 12) return null;
  return '';
}

function looksLikeIngredient(line: string): boolean {
  const p = parseIngredient(line);
  const words = line.split(' ').length;
  if (p.qty !== null && words <= 8) return true;
  if (/לפי הטעם|קורט|קמצוץ|מעט|לקישוט|לטיגון|להברשה/.test(line) && words <= 7) return true;
  if (/(גרם|גר'|ק"ג|קילו|מ"ל|ליטר|כוס|כוסות|כף|כפות|כפית|כפיות|חבילה|חבילת|חבילות|קופסה|קופסת|שקית)/.test(line) && words <= 8) return true;
  return false;
}

const VERB_START = new RegExp(
  `^(ל|מ|ו|ב)?(מערבבים|מוסיפים|מבשלים|אופים|מטגנים|שמים|מחממים|לערבב|להוסיף|לבשל|לאפות|לטגן|לשים|לחמם|לקצוץ|קוצצים|חותכים|לחתוך|מקציפים|להקציף|יוצקים|לשפוך|שופכים|מניחים|להניח|מגישים|להגיש|מכניסים|להכניס|משרים|להשרות|מקלפים|לקלף|מתבלים|לתבל|משמנים|לשמן|מרפדים|לרפד|לשה|לשים|מכסים|לכסות|משאירים|להשאיר|מחלקים|לחלק|מגלגלים|לגלגל|מצננים|לצנן|מסננים|לסנן|טוחנים|לטחון|מבריקים|להבריק)(?![${HEB}])`,
);

function looksLikeStep(line: string): boolean {
  return VERB_START.test(line) || line.split(' ').length > 9;
}

function extractServings(text: string): number | undefined {
  const m =
    text.match(/(?:ל|כ|ל-|כ-)?\s*(\d+)\s*(?:מנות|סועדים|איש|אנשים|יחידות|פרוסות)/) ??
    text.match(/(?:מנות|כמות)\s*[:\-]?\s*(\d+)/);
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) && n > 0 && n < 200 ? n : undefined;
}

function extractMinutes(text: string): number | undefined {
  const m = text.match(/(?:זמן הכנה|זמן כולל|זמן)\s*[:\-]?\s*(\d+)\s*(דקות|דק|שעות|שעה)/);
  if (!m) return undefined;
  const n = Number(m[1]);
  return m[2].startsWith('ש') ? n * 60 : n;
}

export function parseRecipeText(raw: string): ParsedRecipeText {
  const lines = raw
    .split(/\r?\n/)
    .map(cleanLine)
    .filter((l) => l.length > 0);

  const result: ParsedRecipeText = {
    title: '',
    ingredients: [],
    steps: [],
    notes: '',
    servings: extractServings(raw),
    minutes: extractMinutes(raw),
  };
  const notes: string[] = [];
  let section: Section = 'none';
  const unsorted: string[] = [];

  for (const line of lines) {
    const ing = headingMatch(line, INGREDIENT_HEADINGS);
    if (ing !== null) {
      section = 'ingredients';
      if (ing) result.ingredients.push(...ing.split(/[,،]\s*/).map((s) => s.trim()).filter(Boolean));
      continue;
    }
    const step = headingMatch(line, STEP_HEADINGS);
    if (step !== null) {
      section = 'steps';
      if (step) result.steps.push(step);
      continue;
    }
    const note = headingMatch(line, NOTE_HEADINGS);
    if (note !== null) {
      section = 'notes';
      if (note) notes.push(note);
      continue;
    }

    // כותרת: השורה הראשונה, אם היא קצרה ואינה נראית כמו מצרך
    if (!result.title && section === 'none' && unsorted.length === 0 && line.split(' ').length <= 7 && !looksLikeIngredient(line)) {
      result.title = line.replace(/[\p{Extended_Pictographic}\uFE0F\u200d]/gu, '').trim().replace(/[:!.]+$/, '').replace(/^מתכון\s*(ל|של)?\s*[-:]?\s*/, '').trim() || line;
      continue;
    }
    // שורת "6 מנות" / "זמן הכנה" – לא נכנסת למצרכים
    if (/^(?:ל-?)?\d+\s*(מנות|סועדים)$|^זמן\s/.test(line)) continue;

    if (section === 'ingredients') {
      // לפעמים אחרי המצרכים מגיעים שלבים בלי כותרת
      if (looksLikeStep(line) && !looksLikeIngredient(line)) {
        section = 'steps';
        result.steps.push(line);
      } else result.ingredients.push(line);
    } else if (section === 'steps') result.steps.push(line);
    else if (section === 'notes') notes.push(line);
    else unsorted.push(line);
  }

  // בלי כותרות בכלל – ניחוש לפי צורת השורה
  let inSteps = result.steps.length > 0;
  for (const line of unsorted) {
    const short = line.split(' ').length <= 4;
    const ingredientLike = looksLikeIngredient(line) || (short && !VERB_START.test(line));
    if (!inSteps && ingredientLike && !VERB_START.test(line)) result.ingredients.push(line);
    else {
      inSteps = true;
      result.steps.push(line);
    }
  }

  // שלב ארוך עם כמה משפטים ממוספרים בשורה אחת – לפצל
  result.steps = result.steps.flatMap((s) =>
    /\s\d+[.)]\s/.test(s) ? s.split(/\s(?=\d+[.)]\s)/).map(cleanLine).filter(Boolean) : [s],
  );
  result.notes = notes.join('\n');
  return result;
}

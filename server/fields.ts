/** זמנים ומספר מנות, מתוך כל הצורות שבהן אתרים כותבים אותם */
import { parseIngredient } from '../src/lib/scale';
import { detectDurations } from '../src/lib/timers';
import { textLine } from './html';

export type Node = Record<string, unknown>;
export const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && !Array.isArray(v);
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

/** טקסט מתוך מחרוזת או אובייקט */
export const textOf = (v: unknown): string => {
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(textOf).join('\n');
  return isNode(v) ? textOf(v.text ?? v.name ?? v['@value'] ?? '') : '';
};

const ISO = /^P(?:[\d.]+Y)?(?:[\d.]+M)?(?:[\d.]+W)?(?:([\d.,]+)D)?(?:T(?:([\d.,]+)H)?(?:([\d.,]+)M)?(?:([\d.,]+)S)?)?$/i;
/** "00:20" */
const CLOCK = /^(\d{1,2}):([0-5]\d)(?::\d\d)?$/;

function minutesIn(s: string): number {
  const iso = s.match(ISO);
  if (iso) {
    const [days, hours, minutes, seconds] = iso.slice(1).map((x?: string) => Number((x ?? '0').replace(',', '.')) || 0);
    return days * 1440 + hours * 60 + minutes + seconds / 60;
  }
  const clock = s.match(CLOCK);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (/^\d+$/.test(s)) return Number(s);
  return detectDurations(s).reduce((sum, d) => sum + d.seconds, 0) / 60;
}

/** ISO-8601 ("PT1H30M"), מספר דקות, או טקסט ("שעה וחצי") */
export function minutesOf(v: unknown): number | null {
  const s = textLine(textOf(Array.isArray(v) ? v[0] : v).slice(0, 200)) // זמן הוא כמה מילים, ולא עמוד שלם
    .replace(/(\d)\s*(?:minutes?|mins?)\b\.?/gi, '$1 דקות')
    .replace(/(\d)\s*(?:hours?|hrs?)\b\.?/gi, '$1 שעות');
  const minutes = Math.round(minutesIn(s));
  return minutes > 0 && minutes <= 14 * 1440 ? minutes : null;
}

/** יש זמן כולל וחסר אחד משני החלקים? משלימים אותו */
export function splitTotal(prep: number | null, cook: number | null, total: number | null): { prepMinutes: number | null; cookMinutes: number | null } {
  if (!total || (prep && cook)) return { prepMinutes: prep, cookMinutes: cook };
  if (prep) return { prepMinutes: prep, cookMinutes: total > prep ? total - prep : null };
  if (cook) return { prepMinutes: total > cook ? total - cook : null, cookMinutes: cook };
  return { prepMinutes: total, cookMinutes: null };
}

export const timesOf = (r: Node) => splitTotal(minutesOf(r.prepTime), minutesOf(r.cookTime), minutesOf(r.totalTime));

/** "2 כיכרות", "1 loaf": כמה יצא, ולא לכמה אנשים. "12 עוגיות" ו"3 צנצנות" הם כן מספר שאפשר להכפיל */
const WHOLE = /^(?:כ-?)?(\d+)\s*(?:x\s*)?(?:כיכר|עוג(?:ה|ות)(?![א-ת])|תבני|פשטיד|loa(?:f|ves)\b|(?:cake|pie|batch|tray)(?:s|es)?\b)/i;

/** מספר המנות. "תבנית 26 ס"מ" ו"עוגה אחת" הם לא מספר מנות */
export function servingsOf(v: unknown): number | null {
  const items = list(isNode(v) ? (v.value ?? v.name) : v).map((item) => textLine(textOf(item)).replace(/^(?:מתאים\s+)?ל[-־\s]?(?=\d|[א-ת]+ (?:מנות|סועדים))/, ''));
  // ["1", "1 loaf"]: גם המספר הבודד הוא של הכיכר
  const whole = items.map((s) => s.match(WHOLE)?.[1]).find(Boolean);
  for (const s of items) {
    if (s === whole || WHOLE.test(s)) continue;
    const n = /ס["״']{1,2}?מ|ס״מ|קוטר|תבנית|גרם|ק"ג|ליטר|\bcm\b|inch|\bpan\b/i.test(s)
      ? s.match(/(\d+)(?:\s*[-–]\s*\d+)?\s*(?:מנות|סועדים|servings)/i)?.[1]
      : (s.match(/\d+/)?.[0] ?? wordServings(s));
    if (n && Number(n) >= 1 && Number(n) <= 200) return Number(n);
  }
  return null;
}

/** "שש מנות" */
function wordServings(s: string): number | null {
  const { qty, rest } = parseIngredient(s);
  return qty && Number.isInteger(qty) && /^(?:מנות|מנה|סועדים|אנשים)/.test(rest) ? qty : null;
}

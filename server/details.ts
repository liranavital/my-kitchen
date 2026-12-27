/** מנות וזמנים שכתובים ליד מתכון: "זמן הכנה: 20 דקות", ובדפים רבים התווית במקום אחד והערך במקום אחר */
import { minutesOf, servingsOf, splitTotal } from './fields';
import type { Line } from './pageLines';

export interface Details {
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
}

type Kind = 'prep' | 'cook' | 'total' | 'servings' | 'other';
const LABELS: [Kind, string][] = [
  ['total', 'זמן (?:ה?הכנה )?(?:כולל|כללי)|סה"כ(?: זמן)?(?: ה?הכנה)?|משך ה?הכנה|total time'],
  ['cook', '(?:זמן )?(?:ה?בישול|ב?אפי?יה|ה?אפי?יה|ה?צלייה|ה?טיגון|בתנור)(?: ו?ב?(?:בישול|אפי?יה|תנור))?|cook(?:ing)? time'],
  ['prep', 'זמן (?:ה?הכנה|ה?עבודה)|(?:זמן )?(?:הכנה|עבודה)|זמן|prep(?:aration)? time'],
  ['servings', '(?:מספר|כמות) (?:ה?מנות|ה?סועדים|ה?יחידות)|מנות|סועדים|כמות|מתאים ל|מספיק ל|יוצאי?ם|יוצאות|מתקבל(?:ים|ות)|servings|yield'],
  ['other', 'זמן (?:ה?המתנה|ה?קירור|ה?התפחה|ה?השריה|ה?צינון|ה?מנוחה|ה?קריאה)|(?:המתנה|קירור|התפחה|השריה)|דרגת ה?קושי|רמת ה?קושי|קושי|כשרות|סוג|עלות|קלוריות'],
];
const LABEL = new RegExp(`(?<![א-ת])(?:${[LABELS[4], ...LABELS.slice(0, 4)].map(([kind, re]) => `(?<${kind}>${re})`).join('|')})(?![א-ת])`, 'gi');
const [OPENS, ALONE] = [new RegExp(`^(?:${LABEL.source})`, 'i'), new RegExp(`^(?:${LABEL.source})\\s*[:–-]?$`, 'i')];
const PEOPLE = /(?<![\d.,])\d{1,3}(?:\s*[-–]\s*\d+)?\s*(?:מנות|סועדים|אנשים|נפשות|איש)(?![א-ת])/;
const ONLY_PEOPLE = new RegExp(`^(?:מתאים )?ל?-?${PEOPLE.source}$`);
const TIME = /^(?:כ-?\s*)?(?:\d{1,2}:\d\d(?!\d)|\d[\d\s.,:/½¼¾–-]*\s*(?:דק|שע|ש'|ד'|min|hour)|שעה|שעתיים|חצי שעה|רבע שעה|שלושת רבעי)/;
const VALUE = /^(?:ל?-?כ?-?\d|שעה|שעתיים|חצי|רבע|שלושת)/;
const LONGEST = 90;
/** "2 כפות אבקת" לפני "אפייה" הוא לא זמן */
function fits(kind: Kind, value: string): boolean {
  if (kind === 'other') return value.length < 25;
  if (kind === 'servings') return VALUE.test(value) && !/דק|שע/.test(value);
  return TIME.test(value);
}

/** "20 דקות זמן הכנה" או "זמן הכנה: 20 דקות | זמן אפייה: 40 דקות | 6 מנות" */
function inLine(text: string): [Kind, string][] {
  const found = [...text.matchAll(LABEL)].map((m) => ({ kind: (Object.entries(m.groups!).find(([, v]) => v)![0]) as Kind, at: m.index, end: m.index + m[0].length }));
  if (found.length === 0) return [];
  const before = text.slice(0, found[0].at).trim();
  // "15 דק׳ זמן עבודה": הערך לפני התווית. "6 ביצים (לפי מספר הסועדים)" הוא מצרך, ולכן לפני "סועדים" עומד רק מספר
  if (before && fits(found[0].kind, before) && (found[0].kind !== 'servings' || /^[^א-ת]*(?:ל-?|כ-?)?[\d\s–-]+$/.test(before))) return found.map(({ kind, at }, i) => [kind, text.slice(i ? found[i - 1].end : 0, at).trim()]);
  return found.map(({ kind, end }, i) => [kind, text.slice(end, found[i + 1]?.at).replace(/^[\s:–-]+/, '')]);
}

export const isLabel = (text: string) => ALONE.test(text);
/** "25 דקות" לבד, ליד "4 סועדים" */
const ONLY_TIME = new RegExp(`${TIME.source}[א-ת\\s׳'.-]{0,20}$`);
/** "שעה במקרר" בתוך ההכנה הוא שלב, ולא הזמן של כל המתכון */
export const isBareTime = (text: string) => ONLY_TIME.test(text) && inLine(text).length === 0;

/** זו שורה של פרטים, ולא מצרך או שלב */
export const isDetail = (text: string): boolean => {
  if (text.length > LONGEST) return false;
  if (ONLY_PEOPLE.test(text) || (text.length < 25 && ONLY_TIME.test(text))) return true;
  return text.split(/\s*[|·•]\s*/).every((part) => {
    const pairs = inLine(part);
    const opens = OPENS.test(part) || fits(pairs[0]?.[0] ?? 'total', part);
    return pairs.length > 0 && opens && pairs.every(([kind, value]) => value === '' || fits(kind, value));
  });
};

export function detailsIn(lines: Line[]): Details {
  const found = new Map<Kind, number>();
  const put = (kind: Kind, value: string) => {
    if (kind === 'other' || found.has(kind) || !fits(kind, value)) return;
    const n = kind === 'servings' ? servingsOf(value) : minutesOf(value);
    if (n) found.set(kind, n);
  };
  const short = lines.map((l) => l.text).filter((t) => t.length <= LONGEST);
  const parts = short.flatMap((t) => t.split(/\s*[|·•]\s*/));
  const alone = (t = '') => ALONE.test(t);
  // הערך בשורה משלו: פעם הוא מתחת לתווית ופעם מעליה, ובכל הדף באותו סדר
  const firstLabel = parts.findIndex((t) => alone(t));
  const above = firstLabel > 0 && VALUE.test(parts[firstLabel - 1]) && inLine(parts[firstLabel - 1]).length === 0 && !(VALUE.test(parts[firstLabel + 1] ?? '') && !alone(parts[firstLabel + 2]));
  parts.forEach((text, i) => {
    const people = text.match(PEOPLE);
    if (people && !found.has('servings')) put('servings', people[0]);
    for (const [kind, value] of inLine(text)) {
      const near = parts[above ? i - 1 : i + 1] ?? '';
      put(kind, value || (alone(text) && near.length < 30 ? near : ''));
    }
  });
  if (!found.has('prep') && !found.has('cook') && !found.has('total')) {
    const bare = parts.filter((t) => t.length < 25 && ONLY_TIME.test(t));
    if (bare.length === 1) put('total', bare[0]);
  }
  const { prepMinutes, cookMinutes } = splitTotal(found.get('prep') ?? null, found.get('cook') ?? null, found.get('total') ?? null);
  return { servings: found.get('servings'), prepMinutes: prepMinutes ?? undefined, cookMinutes: cookMinutes ?? undefined };
}

/**
 * זיהוי זמנים מתוך טקסט של שלב הכנה ("לאפות 35-40 דקות", "לבשל כשעה וחצי")
 * כדי להציע טיימר בלחיצה אחת במצב בישול.
 */

import { readAndFraction, readNumber } from './hebrewNumber';
import { plain } from './units';

export interface DetectedDuration {
  /** הטקסט כפי שהופיע במתכון */
  text: string;
  seconds: number;
  index: number;
}

const MINUTE = 60;
const HOUR = 3600;
/** "דק" בלי גרש רק אחרי מספר, כי "קצוץ דק" הוא לא זמן */
const UNITS: [RegExp, number][] = [
  [/^(?:שעות|שעה)(?![א-ת])/, HOUR],
  [/^(?:דקות|דקה|דק'?|ד')(?![א-ת])/, MINUTE],
  [/^(?:שניות|שנייה|שניה|שנ')(?![א-ת])/, 1],
];
/** נאמרות גם בלי מספר */
const ALONE: [RegExp, number, number][] = [
  [/^שעתיים(?![א-ת])/, 2, HOUR],
  [/^שעה(?![א-ת])/, 1, HOUR],
  [/^דקה(?![א-ת])/, 1, MINUTE],
];

interface Time {
  seconds: number;
  /** היחידה שנאמרה, בשביל "35-40 דקות" */
  unit: number;
  end: number;
}

const skip = (s: string, at: number, re: RegExp): number => at + (s.slice(at).match(re)?.[0].length ?? 0);

/** "20 דקות", "שעה וחצי", "3/4 שעה", "שעה ו-20 דקות", "ארבעים וחמש דקות" */
function readTime(s: string, at: number): Time | null {
  let count: number;
  let unit: number;
  let end: number;
  const clock = s.slice(at).match(/^(\d{1,2}):([0-5]\d)\s*(?:שעות|שעה)(?![א-ת])/);
  if (clock) return { seconds: Number(clock[1]) * HOUR + Number(clock[2]) * MINUTE, unit: HOUR, end: at + clock[0].length };
  const number = readNumber(s.slice(at));
  if (number) {
    const unitAt = skip(s, at + number.length, /^\s*/);
    const found = UNITS.find(([re]) => re.test(s.slice(unitAt)));
    if (!found) return null;
    count = number.value;
    unit = found[1];
    end = skip(s, unitAt, found[0]);
  } else {
    const found = ALONE.find(([re]) => re.test(s.slice(at)));
    if (!found) return null;
    [, count, unit] = found;
    end = skip(s, at, found[0]);
  }
  const fraction = readAndFraction(s.slice(end));
  if (fraction) {
    count += fraction.value;
    end += fraction.length;
  }
  // "שעה ועשרים דקות" הן זמן אחד
  const more = s.slice(end).match(/^\s*(?:ו-?|\+)\s*/);
  const rest = more && readTime(s, end + more[0].length);
  return rest && rest.unit < unit ? { seconds: count * unit + rest.seconds, unit, end: rest.end } : { seconds: count * unit, unit, end };
}

/** גם טווח: "35-40 דקות", "שעה עד שעה וחצי". מתחילים מהקצה הנמוך, כי עדיף לבדוק מוקדם */
function readDuration(s: string, at: number): Time | null {
  const time = readTime(s, at);
  const number = time ? null : readNumber(s.slice(at));
  if (!time && !number) return null;
  const end = time?.end ?? at + number!.length;
  const between = /(?:^|\s)בין\s+$/.test(s.slice(0, at));
  const link = s.slice(end).match(between ? /^\s*(?:-|עד\s|ל-?|ו-?)\s*/ : /^\s*(?:-|עד\s|או\s)\s*/);
  const top = link && readTime(s, end + link[0].length);
  const low = time?.seconds ?? (top ? number!.value * top.unit : 0);
  return top && top.seconds > low ? { ...top, seconds: low } : time;
}

/** "שכבה דקה" היא לא זמן */
const THIN = /(?:שכבה|פרוסה|רצועה|יריעה|חתיכה|אש|צורה)\s+$/;

export function detectDurations(text: string): DetectedDuration[] {
  const s = plain(text);
  const found: DetectedDuration[] = [];
  // תחילת מילה או מספר. אותיות שימוש: "כ-15 דקות", "לשעה". "בשעה טובה" ו"השעה" הן לא טיימר
  const starts = /(?<![א-ת\d.,/:½¼¾⅓⅔])(?:[וכלבמ]{1,2}-?(?=[\d½¼¾⅓⅔])|[וכל]{1,2}-?(?=[א-ת]))?(?=[\dא-ת½¼¾⅓⅔])/g;
  for (let m = starts.exec(s); m; m = starts.exec(s)) {
    const at = m.index + m[0].length;
    const time = readDuration(s, at);
    if (time && time.seconds >= 1 && !(s.startsWith('דקה', at) && THIN.test(s.slice(0, m.index)))) {
      found.push({ text: text.slice(m.index, time.end).trim(), seconds: Math.round(time.seconds), index: m.index });
      starts.lastIndex = time.end;
    } else if (starts.lastIndex === m.index) starts.lastIndex++;
  }
  return found;
}

/** 125 → "2:05", 3725 → "1:02:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** 90 → "שעה וחצי", 45 → "45 דקות" */
export function formatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return minutes === 1 ? 'דקה' : `${minutes} דקות`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
  if (m === 0) return hours;
  if (m === 30) return `${hours} וחצי`;
  if (m === 15) return `${hours} ורבע`;
  return `${hours} ו-${m} דקות`;
}

/** "עברה שעה ורבע", "עברו 20 דקות" */
export function timePassed(seconds: number): string {
  const time = formatMinutes(Math.round(seconds / 60));
  return time && `${/^(?:שעה|דקה)/.test(time) ? 'עברה' : 'עברו'} ${time}`;
}

export interface KitchenTimer {
  id: string;
  /** "שלב 3" */
  label: string;
  /** שם המתכון, לטיימר שהופעל מתוך בישול */
  detail?: string;
  /** מה קורה בשלב, במילים שלו: "ומטגנים את הבצל 5 דקות". כשמצלצל, "שלב 1" לא אומר לה כלום */
  about?: string;
  recipeId?: string;
  /** שניות */
  total: number;
  endAt: number;
  /** שניות שנותרו, כשהטיימר בהפסקה */
  pausedRemaining: number | null;
  ringing: boolean;
}

export function remainingSeconds(t: KitchenTimer, now: number): number {
  if (t.pausedRemaining !== null) return t.pausedRemaining;
  return Math.max(0, Math.min(t.total, (t.endAt - now) / 1000));
}

/** טיימר שהסתיים מזמן כבר לא מעניין אף אחד */
const FORGET_MS = 2 * 60 * 60 * 1000;

/** הטיימרים שנשמרו לפני שהאפליקציה נסגרה. מי שהסתיים בינתיים מצלצל מיד */
export function reviveTimers(saved: string | null, now: number): KitchenTimer[] {
  try {
    const list: unknown = JSON.parse(saved ?? '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((t): t is KitchenTimer => typeof t?.id === 'string' && Number.isFinite(t.endAt) && Number.isFinite(t.total) && t.total > 0)
      .map((t) => {
        const pausedRemaining = Number.isFinite(t.pausedRemaining) ? t.pausedRemaining : null;
        // השעון של הטלפון זז אחורה: שלא תחכה יותר ממה שביקשה
        const endAt = Math.min(t.endAt, now + t.total * 1000);
        const text = (v: unknown) => (typeof v === 'string' ? v : undefined);
        return { id: t.id, label: text(t.label) ?? 'טיימר', detail: text(t.detail), about: text(t.about), recipeId: text(t.recipeId), total: t.total, endAt, pausedRemaining, ringing: pausedRemaining === null && endAt <= now };
      })
      .filter((t) => t.pausedRemaining !== null || now - t.endAt < FORGET_MS);
  } catch {
    return [];
  }
}

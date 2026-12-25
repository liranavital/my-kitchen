/**
 * זיהוי זמנים מתוך טקסט של שלב הכנה ("לאפות 35-40 דקות", "לבשל כשעה וחצי")
 * כדי להציע טיימר בלחיצה אחת במצב בישול.
 */

export interface DetectedDuration {
  /** הטקסט כפי שהופיע במתכון */
  text: string;
  seconds: number;
  index: number;
}

const HEB = 'א-ת';
// לפני: לא אות עברית, אבל מותרות אותיות שימוש צמודות (כ, ל, ב, ו, מ) ומקף
const PRE = `(?<![${HEB}])(?:[וכלבמ]{1,2}[-־]?)?`;
const POST = `(?![${HEB}])`;
// למילים ("כשעה", "לחצי שעה") מותרות רק כ/ל/ו – כדי ש"בשעה טובה" לא ייחשב לטיימר
const WORD_PRE = `(?<![${HEB}])(?:[וכל]{1,2}[-־]?)?`;
const N = '(\\d+(?:\\.\\d+)?)';
const MIN = `(?:דקות|דקה|דק['׳]|ד['׳])`;
const HOUR = '(?:שעות|שעה)';
const HALF = `(\\s*ו[-־]?(?:חצי|רבע)${POST})?`;

interface Rule {
  re: RegExp;
  toSeconds: (m: RegExpExecArray) => number;
}

const halfOrQuarter = (s: string | undefined) => (!s ? 0 : s.includes('חצי') ? 0.5 : 0.25);

const WORD_DURATIONS: [string, number][] = [
  ['שלושת רבעי שעה', 45 * 60],
  ['שעתיים וחצי', 150 * 60],
  ['שעה וחצי', 90 * 60],
  ['שעה ורבע', 75 * 60],
  ['שעתיים', 120 * 60],
  ['שלוש שעות', 180 * 60],
  ['חצי שעה', 30 * 60],
  ['רבע שעה', 15 * 60],
  ['שעה', 60 * 60],
  ['עשר דקות', 10 * 60],
  ['חמש דקות', 5 * 60],
  ['שלוש דקות', 3 * 60],
  ['שתי דקות', 2 * 60],
  ['דקה', 60],
];

const RULES: Rule[] = [
  // טווח דקות: 35-40 דקות / 10 עד 15 דקות → מתחילים מהקצה הנמוך (עדיף לבדוק מוקדם)
  {
    re: new RegExp(`${PRE}${N}\\s*(?:[-–]|עד)\\s*${N}\\s*${MIN}${POST}`, 'g'),
    toSeconds: (m) => Number(m[1]) * 60,
  },
  // טווח שעות: 2-3 שעות
  {
    re: new RegExp(`${PRE}${N}\\s*(?:[-–]|עד)\\s*${N}\\s*${HOUR}${POST}`, 'g'),
    toSeconds: (m) => Number(m[1]) * 3600,
  },
  // שעות: 2 שעות, 1 וחצי שעות, 2 שעות וחצי
  {
    re: new RegExp(`${PRE}${N}(\\s*ו[-־]?(?:חצי|רבע))?\\s*${HOUR}${POST}${HALF}`, 'g'),
    toSeconds: (m) => (Number(m[1]) + halfOrQuarter(m[2]) + halfOrQuarter(m[3])) * 3600,
  },
  // דקות: 20 דקות
  {
    re: new RegExp(`${PRE}${N}\\s*${MIN}${POST}`, 'g'),
    toSeconds: (m) => Number(m[1]) * 60,
  },
  // שניות
  {
    re: new RegExp(`${PRE}${N}\\s*שניות${POST}`, 'g'),
    toSeconds: (m) => Number(m[1]),
  },
  ...WORD_DURATIONS.map(
    ([word, seconds]): Rule => ({
      re: new RegExp(`${WORD_PRE}${word}${POST}`, 'g'),
      toSeconds: () => seconds,
    }),
  ),
];

export function detectDurations(text: string): DetectedDuration[] {
  const candidates: DetectedDuration[] = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(text))) {
      const seconds = Math.round(rule.toSeconds(m));
      if (seconds > 0) candidates.push({ text: m[0].trim(), seconds, index: m.index });
    }
  }
  // בוחרים התאמות שאינן חופפות, הארוכה קודם
  candidates.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  const result: DetectedDuration[] = [];
  let lastEnd = -1;
  for (const c of candidates) {
    if (c.index < lastEnd) continue;
    result.push(c);
    lastEnd = c.index + c.text.length;
  }
  return result;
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
  return Math.max(0, (t.endAt - now) / 1000);
}

/** טיימר שהסתיים מזמן כבר לא מעניין אף אחד */
const FORGET_MS = 2 * 60 * 60 * 1000;

/** הטיימרים שנשמרו לפני שהאפליקציה נסגרה. מי שהסתיים בינתיים מצלצל מיד */
export function reviveTimers(saved: string | null, now: number): KitchenTimer[] {
  try {
    const list = JSON.parse(saved ?? '[]') as KitchenTimer[];
    return list
      .filter((t) => typeof t?.id === 'string' && Number.isFinite(t.endAt) && Number.isFinite(t.total) && (t.pausedRemaining !== null || now - t.endAt < FORGET_MS))
      .map((t) => ({ ...t, ringing: t.pausedRemaining === null && t.endAt <= now }));
  } catch {
    return [];
  }
}

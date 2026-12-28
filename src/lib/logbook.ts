/**
 * יומן קטן שנשאר בטלפון: באילו ימים נפתח הספר, ואילו תקלות היו. הוא יוצא מכאן רק כשהיא שולחת אותו.
 * אין בו שום מילה מתוך הספר. לכן גם ההודעה של התקלה לא נשמרת: לפעמים יש בה שם של מתכון.
 */
import { parseHash } from '../hooks/useHashRoute';

const KEY = 'mk:logbook';
const MOST_DAYS = 60;
const MOST_FAULTS = 20;

export interface Fault {
  day: string;
  screen: string;
  /** סוג התקלה, כמו TypeError */
  kind: string;
  /** איפה בקוד של האפליקציה */
  where: string;
  times: number;
}
export interface Logbook {
  days: string[];
  faults: Fault[];
}

const DAY = /^\d{4}-\d\d-\d\d$/;
const KIND = /^[A-Za-z]{0,40}(?:Error|Exception)$/;
const PLACE = /^[\w.-]{1,60}\.js:\d{1,9}:\d{1,9}(?: < [\w.-]{1,60}\.js:\d{1,9}:\d{1,9}){0,2}$/;
const SCREEN = /^[a-z]{1,20}$/;

const today = (now: number) => {
  const d = new Date(now);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

/** נבדק גם בקריאה: מה שלא נראה בדיוק כמו שורה של היומן לא נשלח */
export function readLogbook(): Logbook {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Logbook> | null;
    const days = Array.isArray(saved?.days) ? saved.days.filter((d) => typeof d === 'string' && DAY.test(d)) : [];
    const faults = Array.isArray(saved?.faults)
      ? saved.faults.filter((f) => f && DAY.test(f.day) && SCREEN.test(f.screen) && KIND.test(f.kind) && (f.where === '' || PLACE.test(f.where)) && Number.isInteger(f.times) && f.times > 0)
      : [];
    return { days: days.slice(-MOST_DAYS), faults: faults.slice(-MOST_FAULTS).map(({ day, screen, kind, where, times }) => ({ day, screen, kind, where, times })) };
  } catch {
    return { days: [], faults: [] };
  }
}

/** תקלה ביומן עצמו (אין מקום, זיכרון חסום) לא מעניינת אף אחד, ובטח לא אותה */
function edit(change: (book: Logbook) => boolean) {
  try {
    const book = readLogbook();
    if (change(book)) localStorage.setItem(KEY, JSON.stringify({ days: book.days.slice(-MOST_DAYS), faults: book.faults.slice(-MOST_FAULTS) }));
  } catch {
    /* ממשיכים בלעדיו */
  }
}

export const noteDay = (now = Date.now()) =>
  edit(({ days }) => {
    const day = today(now);
    if (days.includes(day)) return false;
    days.push(day);
    return true;
  });

/** מתוך כל מה שיש בתקלה נלקחים רק הסוג והמקום בקבצים של האפליקציה */
function describe(error: unknown): Pick<Fault, 'kind' | 'where'> {
  const { name, stack } = (typeof error === 'object' && error ? error : {}) as Partial<Error>;
  const kind = typeof name === 'string' && KIND.test(name) ? name : 'UnknownError';
  const places = typeof stack === 'string' ? [...stack.matchAll(/\/assets\/([\w.-]{1,57}\.js:\d{1,9}:\d{1,9})(?=\)?\s*(?:\n|$))/g)].slice(0, 3).map((m) => m[1]) : [];
  return { kind, where: places.join(' < ') };
}

export function noteFault(error: unknown, now = Date.now()) {
  edit(({ faults }) => {
    const fault = { ...describe(error), day: today(now), screen: parseHash(location.hash).name };
    const same = faults.find((f) => f.day === fault.day && f.screen === fault.screen && f.kind === fault.kind && f.where === fault.where);
    if (same) same.times++;
    else faults.push({ ...fault, times: 1 });
    return true;
  });
}

/** נקרא פעם אחת בפתיחה */
export function keepLogbook() {
  noteDay();
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && noteDay());
  window.addEventListener('error', (e) => e.error && noteFault(e.error));
  window.addEventListener('unhandledrejection', (e) => noteFault(e.reason));
}

const dayAndMonth = (day: string) => day.split('-').reverse().slice(0, 2).map(Number).join('.');

/** ההודעה כמו שהיא נשלחת, וכמו שהיא רואה אותה לפני כן */
export function logbookText({ days, faults } = readLogbook(), agent = navigator.userAgent): string {
  const phone = agent.match(/(?:iPhone OS|Android) [\d_.]+/)?.[0].replaceAll('_', '.') ?? 'לא ידוע';
  return [
    'איך הספר עובד אצלי',
    `הטלפון: ${phone}`,
    days.length ? `פתחתי את הספר ב-${days.length === 1 ? 'יום אחד' : `${days.length} ימים`}: ${days.map(dayAndMonth).join(', ')}` : 'עוד לא נרשמו ימים',
    faults.length ? 'תקלות:' : 'לא היו תקלות',
    ...faults.map((f) => `${dayAndMonth(f.day)} | ${f.screen} | ${f.kind}${f.times > 1 ? ` | ${f.times} פעמים` : ''}${f.where ? ` | ${f.where}` : ''}`),
  ].join('\n');
}

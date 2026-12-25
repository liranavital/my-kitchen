import { describe, expect, it } from 'vitest';
import { detectDurations, formatClock, formatMinutes, remainingSeconds, reviveTimers, timePassed, type KitchenTimer } from './timers';

const secs = (t: string) => detectDurations(t).map((d) => d.seconds);

describe('detectDurations', () => {
  it('detects minutes and ranges (lower bound)', () => {
    expect(secs('מטגנים 5 דקות עד שהבצל שקוף')).toEqual([300]);
    expect(secs('אופים 35-40 דקות')).toEqual([35 * 60]);
    expect(secs('מבשלים כ-15 דקות')).toEqual([900]);
    expect(secs('לבשל 10 עד 12 דק\'')).toEqual([600]);
  });
  it('detects hours in words and digits', () => {
    expect(secs('מתפיחים כשעה וחצי')).toEqual([90 * 60]);
    expect(secs('מבשלים שעתיים')).toEqual([7200]);
    expect(secs('להשאיר חצי שעה')).toEqual([1800]);
    expect(secs('לבשל 3 שעות')).toEqual([3 * 3600]);
    expect(secs('לצלות 2 שעות וחצי')).toEqual([2.5 * 3600]);
  });
  it('finds several durations in one step', () => {
    expect(secs('לשים 3 דקות, ואז עוד 7 דקות')).toEqual([180, 420]);
  });
  it('ignores temperatures and words containing "שעה"', () => {
    expect(secs('תנור ל-180 מעלות')).toEqual([]);
    expect(secs('בשעה טובה')).toEqual([]);
    expect(secs('השעה מאוחרת')).toEqual([]);
  });
});

describe('זמנים כמו שכותבים בבית', () => {
  const MINUTES: [string, number[]][] = [
    ['אופים 1/2 שעה', [30]],
    ['אופים כ-3/4 שעה', [45]],
    ['אופים ½ שעה', [30]],
    ['אופים 1½ שעות', [90]],
    ['אופים 1.5 שעות', [90]],
    ['אופים 1:30 שעות', [90]],
    ['אופים ארבעים וחמש דקות', [45]],
    ['אופים שעה ו-20 דקות', [80]],
    ['אופים שעה ועשרים דקות', [80]],
    ['אופים שעתיים ורבע', [135]],
    ['אופים שלושת רבעי שעה', [45]],
    ['אופים רבע שעה', [15]],
    ['אופים 45 דק', [45]],
    ['אופים 45 דק׳', [45]],
    ['אופים עשרים דקות', [20]],
    ['אופים ארבע שעות', [240]],
    ['אופים שתי דקות וחצי', [2.5]],
    ['מקציפים 5 דקות ו-30 שניות', [5.5]],
    ['מקציפים 30-40 שניות', [0.5]],
    // טווח הוא זמן אחד, מהקצה הנמוך
    ['אופים שעה עד שעה וחצי', [60]],
    ['אופים חצי שעה-שעה', [30]],
    ['אופים 50 דקות עד שעה', [50]],
    ['אופים שלושים עד ארבעים דקות', [30]],
    ['אופים 10–15 דקות', [10]],
    ['אופים בין 10 ל-15 דקות', [10]],
    ['אופים 10 או 12 דקות', [10]],
    ['אופים בין 10-15 דקות', [10]],
    ['אופים בין 10 ו-15 דקות', [10]],
    // קיצורים ושאר צורות
    ['מערבבים 1 דקה', [1]],
    ["אופים 12 ד'", [12]],
    ["מקציפים 30 שנ'", [0.5]],
    ['אופים 1:30 שעה', [90]],
    ['מבשלים שעה + 20 דקות', [80]],
    // שני זמנים
    ['אופים 10 דקות ו-20 דקות נוספות בלי הכיסוי', [10, 20]],
    ['לשים 10 דקות, מכסים ומתפיחים שעה.', [10, 60]],
    ['מטגנים 3 דקות מכל צד ועוד דקה עם המכסה', [3, 1]],
    ['אופים 20 דקות ב-200 מעלות ואז 40 דקות ב-160', [20, 40]],
  ];
  it('קורא את הזמן הנכון', () => {
    for (const [text, minutes] of MINUTES) expect(secs(text).map((s) => s / 60), text).toEqual(minutes);
  });
  it('לא ממציא זמנים', () => {
    for (const text of ['קוצצים 2 בצלים דק דק', 'מרדדים לשכבה דקה', 'מחממים תנור ל-180 מעלות', 'חותכים ל-4 חלקים', 'מצננים שעות ספורות', 'שלב 3', 'דקים מאוד', 'פורסים לפרוסה דקה', 'חותכים לרצועה דקה', 'מרדדים ליריעה דקה', 'מבשלים על אש דקה']) expect(secs(text), text).toEqual([]);
  });
  it('הטקסט והמקום הם של מה שכתוב בשלב', () => {
    const text = 'אופים כ־35–40 דקות עד שזהוב';
    const [d] = detectDurations(text);
    expect(d.text).toBe('כ־35–40 דקות');
    expect(text.slice(d.index, d.index + d.text.length)).toBe(d.text);
    expect(detectDurations('מתפיחים שעה וחצי במקום חמים').map((x) => x.text)).toEqual(['שעה וחצי']);
  });
});

describe('formatting', () => {
  it('formats a clock', () => {
    expect(formatClock(125)).toBe('2:05');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(40 * 60)).toBe('40:00');
  });
  it('השעון מראה אפס רק כשהזמן באמת נגמר', () => {
    expect([59.2, 0.3, 0, -5].map(formatClock)).toEqual(['1:00', '0:01', '0:00', '0:00']);
  });
  it('formats minutes in Hebrew', () => {
    expect(formatMinutes(45)).toBe('45 דקות');
    expect(formatMinutes(1)).toBe('דקה');
    expect(formatMinutes(70)).toBe('שעה ו-10 דקות');
    expect(formatMinutes(90)).toBe('שעה וחצי');
    expect(formatMinutes(120)).toBe('שעתיים');
    expect(formatMinutes(0)).toBe('');
    expect([59, 60, 75, 180].map(formatMinutes)).toEqual(['59 דקות', 'שעה', 'שעה ורבע', '3 שעות']);
  });
});

describe('טיימרים אחרי שהאפליקציה נסגרה', () => {
  const MIN = 60_000;
  const timer = (over: Partial<KitchenTimer>): KitchenTimer => ({ id: 'a', label: 'שלב 1', total: 600, endAt: 10 * MIN, pausedRemaining: null, ringing: false, ...over });
  const revive = (t: KitchenTimer, now: number) => reviveTimers(JSON.stringify([t]), now)[0];

  it('שום פרט לא נעלם כשהאפליקציה נסגרת ונפתחת', () => {
    const full: Required<KitchenTimer> = { id: 'a', label: 'שלב 1', detail: 'שקשוקה', about: 'ומטגנים את הבצל 5 דקות', recipeId: 'r1', total: 600, endAt: 10 * MIN, pausedRemaining: null, ringing: false };
    expect(revive(full, 4 * MIN)).toEqual(full);
    expect(revive({ ...full, pausedRemaining: 90 }, 4 * MIN)).toEqual({ ...full, pausedRemaining: 90 });
  });
  it('keeps counting from the real clock', () => {
    const t = revive(timer({}), 4 * MIN);
    expect(t.ringing).toBe(false);
    expect(remainingSeconds(t, 4 * MIN)).toBe(360);
  });
  it('rings if the time ended while the app was closed, but not hours later', () => {
    expect(revive(timer({}), 25 * MIN).ringing).toBe(true);
    expect(revive(timer({}), 10 * MIN + 121 * MIN)).toBeUndefined();
  });
  it('בשעון אמיתי: טיימר שרץ ממשיך, ומי שחזרה אחרי שעה וחצי עדיין שומעת שהוא נגמר', () => {
    const start = new Date(2026, 11, 25, 17).getTime();
    const t = timer({ endAt: start + 10 * MIN });
    expect(remainingSeconds(revive(t, start + 4 * MIN), start + 4 * MIN)).toBe(360);
    const late = revive(t, start + 100 * MIN);
    expect(late.ringing).toBe(true);
    expect(remainingSeconds(late, start + 100 * MIN)).toBe(0);
  });
  it('a paused timer waits as long as needed', () => {
    const t = revive(timer({ pausedRemaining: 90 }), 5000 * MIN);
    expect(t.ringing).toBe(false);
    expect(remainingSeconds(t, 5000 * MIN)).toBe(90);
  });
  it('השעון של הטלפון זז אחורה: לא מחכים יותר ממה שביקשה', () => {
    const t = revive(timer({ endAt: 500 * MIN }), 4 * MIN);
    expect(remainingSeconds(t, 4 * MIN)).toBe(600);
    expect(t.endAt).toBe(14 * MIN);
    expect(remainingSeconds(timer({ endAt: 500 * MIN }), 4 * MIN)).toBe(600);
  });
  it('survives broken data', () => {
    expect(reviveTimers(null, 0)).toEqual([]);
    expect(reviveTimers('{', 0)).toEqual([]);
    expect(reviveTimers('[null, {"id":5}]', 0)).toEqual([]);
    expect(reviveTimers('{"a":1}', 0)).toEqual([]);
    expect(reviveTimers('5', 0)).toEqual([]);
    for (const half of ['{"id":"a","total":60}', '{"id":"a","endAt":60000}', '{"id":"a","total":0,"endAt":60000}', '{"total":60,"endAt":60000}']) expect(reviveTimers(`[${half}]`, 0), half).toEqual([]);
    // בלי שם, ועם שדות מסוג אחר
    const [t] = reviveTimers('[{"id":"a","total":60,"endAt":60000,"label":{"x":1},"pausedRemaining":"5"}]', 0);
    expect(t).toMatchObject({ label: 'טיימר', pausedRemaining: null, ringing: false });
    expect(remainingSeconds(t, 0)).toBe(60);
  });
});

describe('timePassed', () => {
  it('מה עבר, בעברית תקינה. טיימר קצר מדקה: אין מה לומר', () => {
    expect([60, 5 * 60, 60 * 60, 75 * 60, 120 * 60].map(timePassed)).toEqual(['עברה דקה', 'עברו 5 דקות', 'עברה שעה', 'עברה שעה ורבע', 'עברו שעתיים']);
    expect(timePassed(20)).toBe('');
  });
});

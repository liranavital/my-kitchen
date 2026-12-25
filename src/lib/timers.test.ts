import { describe, expect, it } from 'vitest';
import { detectDurations, formatClock, formatMinutes, remainingSeconds, reviveTimers, type KitchenTimer } from './timers';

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

describe('formatting', () => {
  it('formats a clock', () => {
    expect(formatClock(125)).toBe('2:05');
    expect(formatClock(3725)).toBe('1:02:05');
  });
  it('formats minutes in Hebrew', () => {
    expect(formatMinutes(45)).toBe('45 דקות');
    expect(formatMinutes(1)).toBe('דקה');
    expect(formatMinutes(70)).toBe('שעה ו-10 דקות');
    expect(formatMinutes(90)).toBe('שעה וחצי');
    expect(formatMinutes(120)).toBe('שעתיים');
    expect(formatMinutes(0)).toBe('');
  });
});

describe('טיימרים אחרי שהאפליקציה נסגרה', () => {
  const MIN = 60_000;
  const timer = (over: Partial<KitchenTimer>): KitchenTimer => ({ id: 'a', label: 'שלב 1', total: 600, endAt: 10 * MIN, pausedRemaining: null, ringing: false, ...over });
  const revive = (t: KitchenTimer, now: number) => reviveTimers(JSON.stringify([t]), now)[0];

  it('keeps counting from the real clock', () => {
    const t = revive(timer({}), 4 * MIN);
    expect(t.ringing).toBe(false);
    expect(remainingSeconds(t, 4 * MIN)).toBe(360);
  });
  it('rings if the time ended while the app was closed, but not hours later', () => {
    expect(revive(timer({}), 25 * MIN).ringing).toBe(true);
    expect(revive(timer({}), 10 * MIN + 121 * MIN)).toBeUndefined();
  });
  it('a paused timer waits as long as needed', () => {
    const t = revive(timer({ pausedRemaining: 90 }), 5000 * MIN);
    expect(t.ringing).toBe(false);
    expect(remainingSeconds(t, 5000 * MIN)).toBe(90);
  });
  it('survives broken data', () => {
    expect(reviveTimers(null, 0)).toEqual([]);
    expect(reviveTimers('{', 0)).toEqual([]);
    expect(reviveTimers('[null, {"id":5}]', 0)).toEqual([]);
  });
});

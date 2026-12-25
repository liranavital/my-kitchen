import { describe, expect, it } from 'vitest';
import { detectDurations, formatClock, formatMinutes } from './timers';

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

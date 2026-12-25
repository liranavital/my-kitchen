import { describe, expect, it, vi } from 'vitest';
import { cookedSummary, timeAgo } from './cooked';

const now = new Date('2026-12-20T12:00:00').getTime();
const daysAgo = (d: number) => now - d * 24 * 60 * 60 * 1000;

describe('timeAgo', () => {
  it('speaks natural Hebrew', () => {
    expect(timeAgo(now - 1000, now)).toBe('היום');
    expect(timeAgo(daysAgo(1), now)).toBe('אתמול');
    expect(timeAgo(daysAgo(2), now)).toBe('שלשום');
    expect(timeAgo(daysAgo(5), now)).toBe('לפני 5 ימים');
    expect(timeAgo(daysAgo(21), now)).toBe('לפני 3 שבועות');
    expect(timeAgo(daysAgo(400), now)).toBe('לפני יותר משנה');
    expect(timeAgo(daysAgo(10), now)).toBe('לפני שבוע');
    expect(timeAgo(daysAgo(15), now)).toBe('לפני שבועיים');
    expect(timeAgo(daysAgo(40), now)).toBe('לפני חודש');
    expect(timeAgo(daysAgo(65), now)).toBe('לפני חודשיים');
    expect(timeAgo(daysAgo(100), now)).toBe('לפני 3 חודשים');
  });

  it('is not confused by the day the clock moves forward', () => {
    vi.stubEnv('TZ', 'Asia/Jerusalem');
    // ב-27 במרץ 2026 בישראל יש רק 23 שעות
    const at = (d: string) => new Date(d).getTime();
    expect(timeAgo(at('2026-03-27T12:00:00'), at('2026-03-28T12:00:00'))).toBe('אתמול');
    expect(timeAgo(at('2026-03-25T12:00:00'), at('2026-03-28T12:00:00'))).toBe('לפני 3 ימים');
    vi.unstubAllEnvs();
  });
});

describe('cookedSummary', () => {
  it('summarises the cooking log', () => {
    expect(cookedSummary(undefined, undefined, now)).toBe('');
    expect(cookedSummary(1, daysAgo(1), now)).toBe('בישלת אותו פעם אחת, אתמול');
    expect(cookedSummary(4, now, now)).toBe('בישלת אותו 4 פעמים. בפעם האחרונה היום');
  });
});

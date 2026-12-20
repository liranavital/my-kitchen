import { describe, expect, it } from 'vitest';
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
  });
});

describe('cookedSummary', () => {
  it('summarises the cooking log', () => {
    expect(cookedSummary(undefined, undefined, now)).toBe('');
    expect(cookedSummary(1, daysAgo(1), now)).toBe('בושל פעם אחת · לאחרונה אתמול');
    expect(cookedSummary(4, now, now)).toBe('בושל 4 פעמים · לאחרונה היום');
  });
});

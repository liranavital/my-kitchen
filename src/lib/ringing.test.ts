import { describe, expect, it } from 'vitest';
import { ringsAt } from './ringing';

const MIN = 60_000;

describe('ringsAt', () => {
  it('דקה וחצי ברצף, ואז תזכורת קצרה כל שלוש דקות', () => {
    expect([0, MIN, 1.4 * MIN].map(ringsAt)).toEqual([true, true, true]);
    expect([1.6 * MIN, 2.9 * MIN].map(ringsAt)).toEqual([false, false]);
    expect([3 * MIN, 3 * MIN + 5000, 6 * MIN].map(ringsAt)).toEqual([true, true, true]);
    expect(ringsAt(3 * MIN + 15_000)).toBe(false);
  });
  it('אחרי שעה מפסיקים', () => {
    expect(ringsAt(57 * MIN)).toBe(true);
    expect(ringsAt(60 * MIN)).toBe(false);
  });
});

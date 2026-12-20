import { describe, expect, it } from 'vitest';
import { hanukkahCandlesTonight, moonPath, shabbatCandlesTonight } from './sky';

describe('moonPath', () => {
  it('is dark at the start of the Hebrew month and full in the middle', () => {
    expect(moonPath(1, 24).lit).toBeLessThan(0.05);
    expect(moonPath(15, 24).lit).toBeGreaterThan(0.97);
    expect(moonPath(8, 24).lit).toBeGreaterThan(0.35);
    expect(moonPath(8, 24).lit).toBeLessThan(0.65);
  });
  it('lights the right side while waxing and the left side while waning', () => {
    expect(moonPath(4, 24).d).toContain('A24,24 0 0,1 0,24');
    expect(moonPath(25, 24).d).toContain('A24,24 0 0,0 0,24');
  });
});

describe('candles', () => {
  it('counts Hanukkah candles by night (the Hebrew day starts at sunset)', () => {
    expect(hanukkahCandlesTonight(new Date(2026, 11, 4, 18))).toBe(1); // ערב חנוכה
    expect(hanukkahCandlesTonight(new Date(2026, 11, 5, 19))).toBe(2);
    expect(hanukkahCandlesTonight(new Date(2026, 11, 11, 19))).toBe(8);
    expect(hanukkahCandlesTonight(new Date(2026, 11, 12, 19))).toBe(0); // נגמר
    expect(hanukkahCandlesTonight(new Date(2026, 11, 6, 10))).toBe(0); // ביום – בלי נרות
  });
  it('lights Shabbat candles on Friday evening only', () => {
    expect(shabbatCandlesTonight(new Date(2026, 11, 25, 17))).toBe(true);
    expect(shabbatCandlesTonight(new Date(2026, 11, 25, 10))).toBe(false);
    expect(shabbatCandlesTonight(new Date(2026, 11, 26, 17))).toBe(false);
  });
});

describe('shabbatOver', () => {
  it('turns to motzaei Shabbat after Shabbat ends', async () => {
    const { shabbatOver } = await import('./sky');
    expect(shabbatOver(new Date(2026, 11, 19, 12))).toBe(false);
    expect(shabbatOver(new Date(2026, 11, 19, 22))).toBe(true);
    expect(shabbatOver(new Date(2026, 11, 18, 22))).toBe(false);
  });
});

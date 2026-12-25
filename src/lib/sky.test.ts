import { describe, expect, it } from 'vitest';
import { cookingDay, greetingFor, hanukkahCandlesTonight, moonPath, shabbatCandlesTonight, skySlot, sunTimes } from './sky';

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

/** שעון ישראל, לא משנה באיזה אזור זמן הבדיקות רצות */
const israel = (iso: string, offset: '+02:00' | '+03:00') => new Date(`${iso}:00${offset}`);

describe('sunTimes', () => {
  const near = (actual: number, iso: string, offset: '+02:00' | '+03:00') => expect(Math.abs(actual - israel(iso, offset).getTime())).toBeLessThan(6 * 60_000);
  it('knows sunrise and sunset in Israel in every season, within a few minutes', () => {
    near(sunTimes(israel('2026-12-25T12:00', '+02:00')).sunset, '2026-12-25T16:41', '+02:00');
    near(sunTimes(israel('2026-12-25T12:00', '+02:00')).sunrise, '2026-12-25T06:36', '+02:00');
    near(sunTimes(israel('2026-06-21T12:00', '+03:00')).sunset, '2026-06-21T19:49', '+03:00');
    near(sunTimes(israel('2026-06-21T12:00', '+03:00')).sunrise, '2026-06-21T05:34', '+03:00');
    near(sunTimes(israel('2026-03-20T12:00', '+02:00')).sunset, '2026-03-20T17:51', '+02:00');
  });
});

describe('skySlot', () => {
  it('19:00 is already night in December and still sunny in June', () => {
    expect(skySlot(israel('2026-12-25T19:00', '+02:00'))).toBe('night');
    expect(skySlot(israel('2026-06-21T19:00', '+03:00'))).toBe('evening');
    expect(skySlot(israel('2026-06-21T18:00', '+03:00'))).toBe('day');
  });
  it('covers the whole day', () => {
    expect(['03:00', '07:00', '13:00', '16:30', '22:00'].map((t) => skySlot(israel(`2026-12-22T${t}`, '+02:00')))).toEqual(['night', 'morning', 'day', 'evening', 'night']);
  });
});

describe('greetingFor', () => {
  // לפי השעון של הטלפון, ולכן בשעון המקומי
  const at = (day: number, hour: number) => greetingFor(new Date(2026, 11, day, hour));
  it('says what one says when coming in', () => {
    expect([at(22, 8), at(22, 13), at(22, 18), at(22, 21), at(22, 23), at(22, 3)]).toEqual(['בוקר טוב', 'צהריים טובים', 'ערב טוב', 'ערב טוב', 'לילה טוב', 'לילה טוב']);
  });
  it('Shabbat from candle lighting until it is over', () => {
    expect([at(25, 10), at(25, 18), at(26, 9), at(26, 21), at(27, 9)]).toEqual(['בוקר טוב', 'שבת שלום', 'שבת שלום', 'שבוע טוב', 'בוקר טוב']);
  });
});

describe('cookingDay', () => {
  const dayOf = (now: Date) => cookingDay(now).getDate();
  it('an ordinary day lasts until midnight, Shabbat and the last day of a holiday until dark', () => {
    expect(dayOf(israel('2026-11-18T22:00', '+02:00'))).toBe(18);
    expect(dayOf(israel('2026-11-20T21:00', '+02:00'))).toBe(20); // ליל שבת
    expect(dayOf(israel('2026-11-21T15:00', '+02:00'))).toBe(21);
    expect(dayOf(israel('2026-11-21T21:00', '+02:00'))).toBe(22);
    expect(dayOf(israel('2027-04-27T21:00', '+03:00'))).toBe(27); // עוד לא היום האחרון
    expect(dayOf(israel('2027-04-28T19:00', '+03:00'))).toBe(28);
    expect(dayOf(israel('2027-04-28T20:30', '+03:00'))).toBe(29);
  });
});

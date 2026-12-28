import { describe, expect, it } from 'vitest';
import { daysUntilShabbat, hebrewDateLabel, hebrewNumeral, featuredOccasion, hebrewDate, nextHoliday, isMimouna, isQuietDay, isYomKippur } from './hebcal';

const d = (s: string) => {
  const [y, m, day] = s.split('-').map(Number);
  return new Date(y, m - 1, day);
};

describe('hebrewDate', () => {
  it('converts civil dates to the Hebrew calendar', () => {
    expect(hebrewDate(d('2026-12-05'))).toEqual({ month: 'Kislev', day: 25 });
    expect(hebrewDate(d('2027-04-22'))).toEqual({ month: 'Nisan', day: 15 });
  });
});

describe('nextHoliday', () => {
  it('finds an upcoming holiday', () => {
    const m = nextHoliday(d('2026-11-28'))!;
    expect(m.occasion.id).toBe('hanukkah');
    expect(m.daysUntil).toBe(7);
  });
  it('knows which day of a multi-day holiday it is', () => {
    const m = nextHoliday(d('2026-12-07'))!;
    expect(m).toMatchObject({ daysUntil: 0, dayOf: 3, length: 8 });
    expect(m.occasion).toMatchObject({ greeting: 'חנוכה שמח', emoji: '🕎' });
  });
  it('handles Purim in a leap year (Adar II)', () => {
    expect(nextHoliday(d('2027-03-15'))).toMatchObject({ occasion: { id: 'purim' }, daysUntil: 8 });
  });
  it('skips holidays that already ended', () => {
    expect(nextHoliday(d('2026-12-20'), 10)).toBeNull();
  });
});

describe('isMimouna', () => {
  it('the day after Passover, and when that is Shabbat, the day after it', () => {
    const days = (from: string, count: number) => Array.from({ length: count }, (_, i) => isMimouna(new Date(d(from).getFullYear(), d(from).getMonth(), d(from).getDate() + i)));
    expect(days('2027-04-27', 4)).toEqual([false, false, true, false]);
    expect(days('2025-04-18', 4)).toEqual([false, false, true, false]); // פסח יצא בשבת, 19 באפריל
    expect(days('2022-04-21', 5)).toEqual([false, false, false, true, false]); // פסח יצא ביום שישי, 22 באפריל
  });
});

describe('shabbat', () => {
  it('counts days to Friday', () => {
    expect(daysUntilShabbat(d('2026-12-16'))).toBe(2); // רביעי
    expect(daysUntilShabbat(d('2026-12-18'))).toBe(0); // שישי
    expect(daysUntilShabbat(d('2026-12-19'))).toBe(0); // שבת
    expect(daysUntilShabbat(d('2026-12-20'))).toBe(5); // ראשון
  });
  it('features Shabbat from Thursday when no holiday is near', () => {
    expect(featuredOccasion(d('2026-12-24'))).toMatchObject({ occasion: { id: 'shabbat' }, daysUntil: 1 });
    expect(featuredOccasion(d('2026-12-25'))).toMatchObject({ occasion: { id: 'shabbat' }, daysUntil: 0 });
    for (const day of ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']) expect(featuredOccasion(d(day)), day).toBeNull();
    expect(featuredOccasion(d('2026-12-25'))!.occasion).toMatchObject({ greeting: 'שבת שלום', emoji: '🕯️' });
  });
  it('features Tu BiShvat two weeks ahead', () => {
    expect(featuredOccasion(d('2027-01-13'))).toMatchObject({ occasion: { id: 'tu-bishvat' }, daysUntil: 10 });
  });
  it('prefers a holiday that is close', () => {
    expect(featuredOccasion(d('2027-04-14'))).toMatchObject({ occasion: { id: 'pesach' }, daysUntil: 8 });
  });
});

describe('isQuietDay', () => {
  it('marks fast and memorial days, including postponements', () => {
    expect(isQuietDay(new Date(2026, 11, 20))).toBe(true); // י' בטבת תשפ"ז
    expect(isQuietDay(new Date(2026, 11, 21))).toBe(false);
    expect(isQuietDay(new Date(2026, 8, 21))).toBe(true); // יום כיפור תשפ"ז
    expect(isQuietDay(new Date(2027, 7, 12))).toBe(true); // ט' באב תשפ"ז
    expect(isQuietDay(new Date(2027, 2, 22))).toBe(true); // תענית אסתר תשפ"ז (י"ג אדר ב')
  });
  it('Yom Kippur, Tisha BeAv and the memorial days begin the evening before, other fasts in the morning', () => {
    for (const eve of [new Date(2027, 9, 10, 19), new Date(2027, 7, 11, 21), new Date(2027, 4, 3, 21), new Date(2027, 4, 10, 21)]) {
      expect(isQuietDay(eve), eve.toString()).toBe(true);
      eve.setHours(12);
      expect(isQuietDay(eve), eve.toString()).toBe(false);
      eve.setDate(eve.getDate() + 1);
      expect(isQuietDay(eve), eve.toString()).toBe(true);
    }
    expect(isQuietDay(new Date(2026, 11, 19, 21))).toBe(false); // ערב י' בטבת
  });
  it('knows Yom Kippur from the evening it begins until midnight after it', () => {
    expect(hebrewDate(d('2027-10-11'))).toEqual({ month: 'Tishri', day: 10 });
    expect(isYomKippur(new Date(2027, 9, 10, 12))).toBe(false);
    expect(isYomKippur(new Date(2027, 9, 10, 19))).toBe(true);
    expect(isYomKippur(new Date(2027, 9, 11, 9))).toBe(true);
    expect(isYomKippur(new Date(2027, 9, 11, 22))).toBe(true);
    expect(isYomKippur(new Date(2027, 9, 12, 0, 5))).toBe(false);
  });
  it('leaves ordinary days and Shabbat alone', () => {
    expect(isQuietDay(new Date(2026, 11, 25))).toBe(false);
    expect(isQuietDay(new Date(2027, 0, 23))).toBe(false); // ט"ו בשבט
  });
});

describe('hebrew date in letters', () => {
  it('writes days the way a Hebrew calendar does', () => {
    expect(hebrewNumeral(1)).toBe('א׳');
    expect(hebrewNumeral(10)).toBe('י׳');
    expect(hebrewNumeral(15)).toBe('ט״ו');
    expect(hebrewNumeral(16)).toBe('ט״ז');
    expect(hebrewNumeral(23)).toBe('כ״ג');
    expect(hebrewNumeral(30)).toBe('ל׳');
    expect(hebrewDateLabel(new Date(2026, 11, 20))).toBe('י׳ בטבת');
  });
});

import { describe, expect, it } from 'vitest';
import { daysUntilShabbat, featuredOccasion, hebrewDate, nextHoliday, occasionHeadline } from './hebcal';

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
    expect(occasionHeadline(m)).toBe('חנוכה שמח! יום 3 מתוך 8 🕎');
  });
  it('handles Purim in a leap year (Adar II)', () => {
    expect(nextHoliday(d('2027-03-15'))).toMatchObject({ occasion: { id: 'purim' }, daysUntil: 8 });
  });
  it('skips holidays that already ended', () => {
    expect(nextHoliday(d('2026-12-20'), 10)).toBeNull();
  });
});

describe('shabbat', () => {
  it('counts days to Friday', () => {
    expect(daysUntilShabbat(d('2026-12-16'))).toBe(2); // רביעי
    expect(daysUntilShabbat(d('2026-12-18'))).toBe(0); // שישי
    expect(daysUntilShabbat(d('2026-12-19'))).toBe(0); // שבת
    expect(daysUntilShabbat(d('2026-12-20'))).toBe(5); // ראשון
  });
  it('features Shabbat from Wednesday when no holiday is near', () => {
    expect(featuredOccasion(d('2026-12-23'))).toMatchObject({ occasion: { id: 'shabbat' }, daysUntil: 2 });
    expect(featuredOccasion(d('2026-12-20'))).toBeNull();
    expect(occasionHeadline(featuredOccasion(d('2026-12-25'))!)).toBe('שבת שלום 🕯️');
  });
  it('features Tu BiShvat two weeks ahead', () => {
    expect(featuredOccasion(d('2027-01-13'))).toMatchObject({ occasion: { id: 'tu-bishvat' }, daysUntil: 10 });
  });
  it('prefers a holiday that is close', () => {
    expect(featuredOccasion(d('2027-04-14'))).toMatchObject({ occasion: { id: 'pesach' }, daysUntil: 8 });
  });
});

import { describe, expect, it } from 'vitest';
import { contextLine, DAILY_LINES, lineOfTheDay } from './dailyLines';
import type { Recipe } from '../types';

const r = (extra: Partial<Recipe>) => ({ id: 'x', title: 'שקשוקה', favorite: false, ...extra }) as Recipe;

describe('contextLine', () => {
  it('speaks about tonight when it is a Hanukkah evening', () => {
    expect(contextLine(new Date(2026, 11, 7, 18), [])).toBe('הערב מדליקים נר רביעי של חנוכה 🕎');
  });
  it('knows Friday and Shabbat eve', () => {
    expect(contextLine(new Date(2026, 11, 25, 10), [])).toContain('ערב שבת');
    expect(contextLine(new Date(2026, 11, 25, 18), [])).toContain('שבת שלום');
  });
  it('remembers what she cooked yesterday', () => {
    const now = new Date(2026, 11, 22, 9);
    expect(contextLine(now, [r({ lastCooked: new Date(2026, 11, 21, 19).getTime() })])).toBe('אתמול בישלת שקשוקה – בתאבון 🌸');
  });
  it('stays quiet on an ordinary day, and the daily line is stable through the day', () => {
    expect(contextLine(new Date(2026, 11, 22, 9), [])).toBeNull();
    expect(lineOfTheDay(new Date(2026, 11, 22, 7))).toBe(lineOfTheDay(new Date(2026, 11, 22, 23)));
    expect(DAILY_LINES).toContain(lineOfTheDay(new Date(2026, 11, 22)));
  });
});

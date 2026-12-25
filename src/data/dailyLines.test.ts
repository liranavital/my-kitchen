import { describe, expect, it } from 'vitest';
import { contextLine, DAILY_LINES, lineOfTheDay } from './dailyLines';
import { isQuietDay } from '../lib/hebcal';
import { isPassover } from '../lib/passover';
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
  it('remembers what she cooked yesterday, and never runs over two lines', () => {
    const now = new Date(2026, 11, 22, 9);
    const line = (title: string, cooked = new Date(2026, 11, 21, 19)) => contextLine(now, [r({ title, lastCooked: cooked.getTime() })]);
    expect(line('שקשוקה')).toBe('אתמול בישלת שקשוקה. בטח היה טעים 🌸');
    expect(line('תפוחי אדמה פריכים בתנור עם רוזמרין')).toBe('אתמול בישלת תפוחי אדמה פריכים בתנור עם רוזמרין 🌸');
    expect(line('מתכון עם שם ארוך מאוד מאוד שאי אפשר להכניס לשתי שורות')).toBeNull();
    expect(line('שקשוקה', new Date(2026, 11, 20, 19))).toBeNull();
  });

  it.each<[string, Date, string | null]>([
    // חנוכה: כבר בבוקר, בשישי לפני נרות השבת, ובשבת אחרי שהיא יוצאת
    ['ערב חנוכה בשישי', new Date(2026, 11, 4, 9), 'היום מדליקים נר ראשון של חנוכה, לפני נרות השבת 🕎'],
    ['שישי בלילה', new Date(2026, 11, 4, 20), 'שבת שלום וחנוכה שמח 🕎'],
    ['שבת בבוקר', new Date(2026, 11, 5, 9), 'במוצאי שבת מדליקים נר שני של חנוכה 🕎'],
    ['מוצאי שבת', new Date(2026, 11, 5, 21), 'הערב מדליקים נר שני של חנוכה 🕎'],
    ['בוקר של חול', new Date(2026, 11, 7, 8), 'הערב מדליקים נר רביעי של חנוכה 🕎'],
    ['היום האחרון', new Date(2026, 11, 12, 10), 'היום האחרון של חנוכה. חג אורים שמח 🕎'],
    ['אחרי שחנוכה נגמר', new Date(2026, 11, 13, 10), null],
    // חגים: מודיעים בבוקר שלפני, ומברכים מהערב
    ['ערב ראש השנה בשבת', new Date(2027, 9, 1, 9), 'הערב נכנסים שבת וראש השנה. שנה טובה ומתוקה 🍎'],
    ['ראש השנה', new Date(2027, 9, 3, 9), 'שנה טובה ומתוקה 🍎'],
    ['ערב יום כיפור', new Date(2027, 9, 10, 9), 'הערב נכנס יום כיפור. גמר חתימה טובה 🤍'],
    ['כל נדרי', new Date(2027, 9, 10, 20), null],
    ['יום כיפור', new Date(2027, 9, 11, 9), null],
    ['שבת חול המועד', new Date(2027, 3, 24, 9), 'שבת שלום ומועדים לשמחה 🍷'],
    ['ערב שמחת תורה', new Date(2026, 9, 2, 9), 'הערב נכנסים שבת ושמחת תורה. חג שמח 🌿'],
    ['ערב פסח', new Date(2027, 3, 21, 9), 'הערב חוגגים את ליל הסדר. חג שמח 🍷'],
    ['ליל הסדר', new Date(2027, 3, 21, 22), 'חג פסח שמח 🍷'],
    ['חול המועד', new Date(2027, 3, 26, 9), 'מועדים לשמחה 🍷'],
    ['ערב שביעי של פסח', new Date(2027, 3, 27, 9), 'הערב נכנס שביעי של פסח. חג שמח 🍷'],
    ['יום הזיכרון', new Date(2027, 4, 11, 9), null],
    ['יום העצמאות', new Date(2027, 4, 12, 9), 'יום עצמאות שמח 🔥'],
    ['ערב שבועות', new Date(2027, 5, 10, 9), 'הערב נכנס שבועות. חג שמח 🧀'],
    ['פורים', new Date(2027, 2, 23, 9), 'פורים שמח 🎭'],
    // שבת רגילה
    ['שבת', new Date(2026, 9, 31, 11), 'שבת של מנוחה וטעמים טובים 🤍'],
    ['אחרי שבת', new Date(2026, 9, 31, 22), null],
  ])('%s', (_, now, expected) => expect(contextLine(now, [])).toBe(expected));

  it('five years, morning to night: short, no dashes, no bread before Passover, quiet on sad days', () => {
    for (let day = new Date(2026, 0, 1); day.getFullYear() < 2031; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
      for (const hour of [8, 13, 22]) {
        const now = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour);
        const line = contextLine(now, []);
        if (isQuietDay(now)) expect(line, now.toString()).toBeNull();
        if (!line) continue;
        expect(line.length, line).toBeLessThanOrEqual(56);
        expect(line).not.toMatch(/[–—]|undefined/);
        if (isPassover(now)) expect(line).not.toContain('חלה');
      }
    }
  });
  it('stays quiet on an ordinary day, and the daily line is stable through the day', () => {
    expect(contextLine(new Date(2026, 11, 22, 9), [])).toBeNull();
    expect(lineOfTheDay(new Date(2026, 11, 22, 7))).toBe(lineOfTheDay(new Date(2026, 11, 22, 23)));
    expect(DAILY_LINES).toContain(lineOfTheDay(new Date(2026, 11, 22)));
  });
  it('the daily line changes at midnight in summer too, and every day has another one', () => {
    expect(lineOfTheDay(new Date(2027, 6, 5, 0, 5))).toBe(lineOfTheDay(new Date(2027, 6, 5, 23, 55)));
    const month = Array.from({ length: DAILY_LINES.length }, (_, i) => lineOfTheDay(new Date(2026, 11, 20 + i, 9)));
    expect(new Set(month).size).toBe(DAILY_LINES.length);
    for (const line of DAILY_LINES) expect(line).not.toMatch(/[–—]/);
  });
});

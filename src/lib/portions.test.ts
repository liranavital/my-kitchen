import { describe, expect, it } from 'vitest';
import { amountText, clearPortion, forServings, savedServings, savedTicks, saveServings, saveTicks, servingsText, writtenFor } from './portions';

function memory(initial?: string) {
  const m = new Map<string, string>(initial === undefined ? [] : [['mk:portions', initial]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}
const HOUR = 3_600_000;
const LINES = ['2 ביצים', 'לקישוט:', '1 בצל', '2 ביצים'];

describe('כמה מנות', () => {
  it('נשמר מהקנייה ועד הבישול, לכל מתכון בנפרד', () => {
    const s = memory();
    saveServings('a', 8, 0, s);
    saveServings('b', 3, 0, s);
    saveServings('a', 9, HOUR, s);
    expect(savedServings(2 * 24 * HOUR, s)).toEqual({ a: 9, b: 3 });
    // בחרה ביום ראשון בבוקר, קנתה, ומבשלת ביום שישי בצהריים
    expect(savedServings(5 * 24 * HOUR + 4 * HOUR, s)).toEqual({ a: 9, b: 3 });
    expect(savedServings(8 * 24 * HOUR + 2 * HOUR, s)).toEqual({});
  });
  it('חזרה ל"כמו במתכון" היא לא בחירה, ולא נזכרת', () => {
    const s = memory();
    saveServings('a', 8, 0, s);
    saveServings('a', undefined, 1, s);
    expect(savedServings(2, s)).toEqual({});
  });
  it('אומרים "מנה אחת" ולא "1 מנות"', () => {
    expect([0.5, 1, 1.5, 4].map(servingsText)).toEqual(['חצי מנה', 'מנה אחת', '1½ מנות', '4 מנות']);
    expect([0.5, 1, 1.5, 4].map(forServings)).toEqual(['לחצי מנה', 'למנה אחת', 'ל-1½ מנות', 'ל-4 מנות']);
  });
  it('כשלא כתוב כמה מנות יוצאות לא ממציאים מספר', () => {
    const known = { servings: 4 };
    expect([2, 4, 8].map((n) => amountText(known, n))).toEqual(['2 מנות', '4 מנות', '8 מנות']);
    expect(writtenFor(known)).toBe('ל-4 מנות');
    const unknown = { servings: 4, servingsGuessed: true } as const;
    expect([2, 4, 8, 12].map((n) => amountText(unknown, n))).toEqual(['חצי כמות', '', 'כמות כפולה', 'פי 3 מהמתכון']);
    expect(writtenFor(unknown)).toBe('כמו במתכון המקורי');
  });
});

describe('מה כבר הוצא', () => {
  it('נשמר לאותו יום, גם כששורה חוזרת פעמיים', () => {
    const s = memory();
    saveTicks('a', LINES, new Set([0, 2]), 0, s);
    expect([...savedTicks('a', LINES, HOUR, s)]).toEqual([0, 2]);
    expect(savedTicks('b', LINES, HOUR, s).size).toBe(0);
    expect(savedTicks('a', LINES, 15 * HOUR, s).size).toBe(0);
  });
  it('שורה שהשתנתה כבר לא מסומנת', () => {
    const s = memory();
    saveTicks('a', LINES, new Set([0, 2]), 0, s);
    expect([...savedTicks('a', ['3 ביצים', ...LINES.slice(1)], HOUR, s)]).toEqual([2]);
  });
  it('שינוי במנות לא מאריך את חיי הסימונים', () => {
    const s = memory();
    saveTicks('a', LINES, new Set([0]), 0, s);
    saveServings('a', 8, 13 * HOUR, s);
    expect(savedTicks('a', LINES, 15 * HOUR, s).size).toBe(0);
  });
});

it('המנות והסימונים נזכרים יחד, בשעון אמיתי, ואף אחד מהם לא מוחק את השני', () => {
  const s = memory();
  const noon = new Date(2026, 11, 25, 12).getTime();
  saveServings('a', 8, noon, s);
  saveTicks('a', LINES, new Set([0]), noon + 1, s);
  expect(savedServings(noon + HOUR, s)).toEqual({ a: 8 });
  saveServings('a', 6, noon + 2, s);
  expect([...savedTicks('a', LINES, noon + HOUR, s)]).toEqual([0]);
  expect(savedTicks('a', LINES, noon + 20 * HOUR, s).size).toBe(0);
});

it('בסוף הבישול מתחילים מהתחלה', () => {
  const s = memory();
  saveServings('a', 8, 0, s);
  saveTicks('a', LINES, new Set([0]), 0, s);
  clearPortion('a', 1, s);
  expect(savedServings(2, s)).toEqual({});
  expect(savedTicks('a', LINES, 2, s).size).toBe(0);
});

it('זיכרון פגום או טלפון מלא לא מפילים כלום', () => {
  for (const bad of ['', '{', '5', 'null', '[1]', '{"a":null}', '{"a":{"at":"x"}}', '{"a":{"at":1,"servings":"8","ticks":5}}']) {
    expect(savedServings(2, memory(bad)), bad).toEqual({});
    expect(savedTicks('a', LINES, 2, memory(bad)).size, bad).toBe(0);
  }
  const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  expect(() => saveServings('a', 8, 0, full)).not.toThrow();
});

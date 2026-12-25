import { describe, expect, it } from 'vitest';
import { clearCookProgress, cookingNow, getCookProgress, setCookProgress } from './cookProgress';

function memory(initial?: string) {
  const m = new Map<string, string>(initial === undefined ? [] : [['mk:cooking', initial]]);
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}
const HOUR = 3_600_000;

describe('cook progress', () => {
  it('remembers the step and the servings until the cooking is over', () => {
    const s = memory();
    setCookProgress({ recipeId: 'r1', step: 3, servings: 8 }, 1000, s);
    expect(getCookProgress('r1', 1000 + HOUR, s)).toEqual({ recipeId: 'r1', step: 3, servings: 8, at: 1000 });
    clearCookProgress('r1', 1000 + HOUR, s);
    expect(getCookProgress('r1', 1000 + HOUR, s)).toBeNull();
  });
  it('forgets yesterday, and the first step is not "in the middle"', () => {
    const s = memory();
    setCookProgress({ recipeId: 'r1', step: 3 }, 0, s);
    expect(getCookProgress('r1', 7 * HOUR, s)).toBeNull();
    setCookProgress({ recipeId: 'r1', step: 0 }, 0, s);
    expect(getCookProgress('r1', 10, s)).toBeNull();
  });
  it('a dough that rests overnight is still there in the morning', () => {
    const s = memory();
    setCookProgress({ recipeId: 'dough', step: 3, slow: true }, 0, s);
    expect(getCookProgress('dough', 12 * HOUR, s)?.step).toBe(3);
    expect(getCookProgress('dough', 25 * HOUR, s)).toBeNull();
  });
  it('בשעון אמיתי: מי שעצרה כבר בשלב השני חוזרת אליו גם אחרי חמש שעות, ולמחרת מתחילים מחדש', () => {
    const s = memory();
    const evening = new Date(2026, 11, 25, 17).getTime();
    setCookProgress({ recipeId: 'stew', step: 1 }, evening, s);
    expect(getCookProgress('stew', evening + 5 * HOUR, s)?.step).toBe(1);
    expect(getCookProgress('stew', evening + 15 * HOUR, s)).toBeNull();
  });
  it('two dishes at once: each keeps its own place, the last one touched comes first', () => {
    const s = memory();
    setCookProgress({ recipeId: 'soup', step: 2 }, 1, s);
    setCookProgress({ recipeId: 'cake', step: 1 }, 2, s);
    setCookProgress({ recipeId: 'cake', step: 4 }, 3, s);
    expect(cookingNow(4, s).map((p) => [p.recipeId, p.step])).toEqual([['cake', 4], ['soup', 2]]);
    clearCookProgress('cake', 5, s);
    expect(getCookProgress('soup', 6, s)?.step).toBe(2);
    expect(cookingNow(6, s)).toHaveLength(1);
  });
  it('reads what the previous version saved', () => {
    expect(getCookProgress('r1', 10, memory('{"recipeId":"r1","step":2,"at":1}'))?.step).toBe(2);
  });
  it('survives broken data', () => {
    for (const bad of ['', '{', '5', 'null', '[null]', '{"recipeId":1}', '{"recipeId":"a","step":"2","at":1}', '[{"recipeId":"a","step":2}]']) {
      expect(cookingNow(1, memory(bad)), bad).toEqual([]);
      expect(getCookProgress('a', 1, memory(bad)), bad).toBeNull();
    }
  });
});

import { describe, expect, it } from 'vitest';
import { clearCookProgress, getCookProgress, setCookProgress } from './cookProgress';

function memory(initial?: string) {
  const m = new Map<string, string>(initial === undefined ? [] : [['mk:cooking', initial]]);
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
const HOUR = 3_600_000;

describe('cook progress', () => {
  it('remembers the step until the cooking is over', () => {
    const s = memory();
    setCookProgress('r1', 3, 1000, s);
    expect(getCookProgress(1000 + HOUR, s)).toEqual({ recipeId: 'r1', step: 3, at: 1000 });
    clearCookProgress(s);
    expect(getCookProgress(1000 + HOUR, s)).toBeNull();
  });
  it('forgets yesterday, and the first step is not "in the middle"', () => {
    const s = memory();
    setCookProgress('r1', 3, 0, s);
    expect(getCookProgress(7 * HOUR, s)).toBeNull();
    setCookProgress('r1', 0, 0, s);
    expect(getCookProgress(10, s)).toBeNull();
  });
  it('survives broken data', () => {
    for (const bad of ['', '{', '5', '{"recipeId":1}', '{"recipeId":"a","step":"2","at":1}']) expect(getCookProgress(1, memory(bad))).toBeNull();
  });
});

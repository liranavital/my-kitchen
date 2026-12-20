import { describe, expect, it } from 'vitest';
import { pickSurprise, surpriseWeights } from './surprise';
import type { Recipe } from '../types';

const r = (id: string, extra: Partial<Recipe> = {}) => ({ id, title: id, favorite: false, ...extra }) as Recipe;
const now = 1_000 * 24 * 60 * 60 * 1000;

describe('surprise me', () => {
  it('favours favourites and avoids what was just cooked or just shown', () => {
    const [plain, fav, cookedYesterday, shown] = surpriseWeights(
      [r('a'), r('b', { favorite: true }), r('c', { lastCooked: now - 24 * 60 * 60 * 1000 }), r('d')],
      now,
      'd',
    );
    expect(fav).toBeGreaterThan(plain);
    expect(cookedYesterday).toBeLessThan(plain);
    expect(shown).toBeLessThan(cookedYesterday);
  });
  it('picks deterministically with a given random value', () => {
    const list = [r('a'), r('b'), r('c')];
    expect(pickSurprise(list, () => 0)!.id).toBe('a');
    expect(pickSurprise(list, () => 0.99)!.id).toBe('c');
    expect(pickSurprise([], () => 0.5)).toBeNull();
  });
});

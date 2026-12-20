import { describe, expect, it } from 'vitest';
import { dayNumber, recipeOfTheDay } from './recipeOfDay';
import type { Recipe } from '../types';

const r = (id: string, extra: Partial<Recipe> = {}) => ({ id, title: id, favorite: false, ...extra }) as Recipe;
const list = [r('a'), r('b'), r('c'), r('d', { favorite: true })];

describe('recipeOfTheDay', () => {
  it('is stable through the day and changes across days', () => {
    const morning = new Date(2026, 11, 20, 7, 0);
    const night = new Date(2026, 11, 20, 23, 30);
    expect(recipeOfTheDay(list, morning)!.id).toBe(recipeOfTheDay(list, night)!.id);
    const week = Array.from({ length: 14 }, (_, i) => recipeOfTheDay(list, new Date(2026, 11, 20 + i))!.id);
    expect(new Set(week).size).toBeGreaterThan(1);
  });
  it('skips what was cooked in the last three days when possible', () => {
    const now = new Date(2026, 11, 20, 12);
    const cooked = list.map((x) => (x.id === 'd' ? x : { ...x, lastCooked: now.getTime() - 86_400_000 }));
    expect(recipeOfTheDay(cooked, now)!.id).toBe('d');
  });
  it('handles an empty book and counts days locally', () => {
    expect(recipeOfTheDay([], new Date())).toBeNull();
    expect(dayNumber(new Date(2026, 11, 21, 0, 1)) - dayNumber(new Date(2026, 11, 20, 23, 59))).toBe(1);
  });
});

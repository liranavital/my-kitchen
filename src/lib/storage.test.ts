import { describe, expect, it } from 'vitest';
import { upgradeSeeds } from './storage';
import { SEED_RECIPES } from '../data/seed';
import type { Recipe } from '../types';

describe('upgradeSeeds', () => {
  it('fills new seed fields for users seeded by an older version, without touching her edits', () => {
    const soup = SEED_RECIPES.find((r) => r.id === 'seed-chicken-soup')!;
    const old: Recipe = { ...soup, occasions: undefined, from: undefined, story: 'הסיפור שלי', createdAt: 1, updatedAt: 1 };
    const mine: Recipe = { ...soup, id: 'my-own', occasions: undefined, createdAt: 1, updatedAt: 1 };
    const [up, ...rest] = upgradeSeeds([old, mine]);
    expect(rest).toEqual([]);
    expect(up.occasions).toEqual(soup.occasions);
    expect(up.from).toBe(soup.from);
    expect(up.story).toBe('הסיפור שלי');
  });
});

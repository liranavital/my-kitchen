import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../../types';
import { normalizeRecipe } from '../../lib/recipe';
import { isHeaderLine, parseIngredient } from '../../lib/scale';
import { ingredientsForSteps } from '../../lib/stepIngredients';
import { cookSteps } from '../../lib/steps';
import { detectDurations } from '../../lib/timers';
import { COLLECTION, STARTER_RECIPES } from './index';

describe('מתכוני הדוגמה', () => {
  it('have unique ids and titles', () => {
    expect(new Set(COLLECTION.map((r) => r.id)).size).toBe(COLLECTION.length);
    expect(new Set(COLLECTION.map((r) => r.title)).size).toBe(COLLECTION.length);
    expect(COLLECTION.length).toBeGreaterThanOrEqual(30);
  });

  it('keep the six ids that already exist in her book', () => {
    const ids = COLLECTION.map((r) => r.id);
    for (const id of ['seed-shakshuka', 'seed-chicken-soup', 'seed-israeli-salad', 'seed-challah', 'seed-chocolate-cake', 'seed-sufganiyot']) expect(ids).toContain(id);
  });

  it('start the book with something in every category', () => {
    for (const c of CATEGORIES) expect(STARTER_RECIPES.some((r) => r.categories.includes(c.id)), c.label).toBe(true);
    expect(STARTER_RECIPES.every((r) => !('starter' in r))).toBe(true);
  });

  it.each(COLLECTION.map((r) => [r.title, r] as const))('%s: complete and survives the entrance gate unchanged', (_, { starter: _s, ...r }) => {
    const saved = { ...r, createdAt: 1, updatedAt: 1 };
    expect(normalizeRecipe(saved)).toEqual(saved);
    expect(r.ingredients.length).toBeGreaterThanOrEqual(4);
    expect(r.steps.length).toBeGreaterThanOrEqual(3);
    expect(r.prepMinutes).toBeGreaterThan(0);
    expect(r.notes).not.toBe('');
  });

  it.each(COLLECTION.map((r) => [r.title, r] as const))('%s: almost every ingredient has an amount that can be recalculated', (_, r) => {
    const lines = r.ingredients.filter((l) => !isHeaderLine(l));
    const without = lines.filter((l) => parseIngredient(l).qty === null);
    expect(without.length, without.join(' | ')).toBeLessThanOrEqual(3);
  });

  // כמות שלא מופיעה בשום שלב נשכחת, וכמות שמופיעה פעמיים נמזגת פעמיים
  it.each(COLLECTION.map((r) => [r.title, r] as const))('%s: every amount shows under exactly one step', (_, r) => {
    const lines = r.ingredients.filter((l) => !isHeaderLine(l));
    expect(ingredientsForSteps(cookSteps(r.steps), r.ingredients).flat().sort()).toEqual([...lines].sort());
  });

  it.each(COLLECTION.filter((r) => r.cookMinutes > 0).map((r) => [r.title, r] as const))('%s: has at least one step with a timer', (_, r) => {
    expect(r.steps.some((s) => detectDurations(s).length > 0)).toBe(true);
  });
});

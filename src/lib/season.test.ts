import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../test/fixtures';
import type { Recipe } from '../types';
import { offSeason, seasonalReason, seasonOf } from './season';

const recipe = (title: string, extra: Partial<Recipe> = {}): Recipe => ({
  ...FIXTURES[0], occasions: [], id: 'r', title, ingredients: [], createdAt: 1, updatedAt: 1, ...extra,
});
const on = (month: number) => new Date(2026, month - 1, 15);

describe('עונות', () => {
  it('כל חודש בעונה הנכונה', () => {
    const seasons = Array.from({ length: 12 }, (_, i) => seasonOf(on(i + 1)));
    expect(seasons).toEqual(['winter', 'winter', 'between', 'between', 'between', 'summer', 'summer', 'summer', 'summer', 'between', 'between', 'winter']);
  });

  it('תבשיל חם לא מוצע בקיץ, וסלט כן', () => {
    const soup = recipe('מרק עדשים', { categories: ['soups'] });
    expect(offSeason(soup, on(7))).toBe(true);
    expect(seasonalReason(soup, on(7))).toBeNull();
    expect(offSeason(soup, on(1))).toBe(false);
    expect(seasonalReason(soup, on(1))).toBe('מחמם את הבית בחורף');
    expect(seasonalReason(soup, on(4))).toBeNull();
    expect(seasonalReason(recipe('סלט ירוק', { categories: ['salads'] }), on(7))).toBe('קליל לימים חמים');
  });

  it('מרק קר הוא מתכון לקיץ, אבל "בבוקר" ו"קרם" הם לא "קר"', () => {
    expect(offSeason(recipe('מרק מלפפונים קר', { categories: ['soups'] }), on(7))).toBe(false);
    for (const title of ['שקשוקה של שישי בבוקר', 'עוגת קרם']) expect(seasonalReason(recipe(title), on(7))).toBeNull();
  });

  it('פרי בעונה רק כשהמתכון באמת עליו, וכשהוא טרי', () => {
    expect(seasonalReason(recipe('חצילים בטחינה'), on(8))).toBe('עכשיו העונה של חצילים');
    expect(seasonalReason(recipe('חצילים בטחינה'), on(2))).toBeNull();
    expect(seasonalReason(recipe('עוגה', { ingredients: ['לציפוי:', '2 כוסות תותים'] }), on(1))).toBe('עכשיו העונה של תותים');
    expect(seasonalReason(recipe('עוגה', { ingredients: ['2 כוסות תותים קפואים'] }), on(1))).toBeNull();
    expect(seasonalReason(recipe('מרק עוף', { ingredients: ['עוף', 'גזר', 'קישוא'] }), on(6))).toBeNull();
  });
});

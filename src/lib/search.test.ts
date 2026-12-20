import { describe, expect, it } from 'vitest';
import { normalize, searchRecipes } from './search';
import { SEED_RECIPES } from '../data/seed';
import type { Recipe } from '../types';

const recipes: Recipe[] = SEED_RECIPES.map((r, i) => ({ ...r, createdAt: i, updatedAt: i }));
const titles = (list: Recipe[]) => list.map((r) => r.title);

describe('normalize', () => {
  it('removes niqqud, unifies final letters and quotes', () => {
    expect(normalize('שָׁלוֹם')).toBe('שלומ');
    expect(normalize('ק"ג')).toBe('קג');
    expect(normalize('  עוף   ממולא ')).toBe('עופ ממולא');
    expect(normalize('Chocolate')).toBe('chocolate');
  });
});

describe('searchRecipes', () => {
  it('returns everything for an empty query, favorites first', () => {
    const all = searchRecipes(recipes, { query: '' });
    expect(all).toHaveLength(recipes.length);
    expect(all[0].favorite).toBe(true);
  });
  it('finds by recipe name, including partial typing', () => {
    expect(titles(searchRecipes(recipes, { query: 'שקשוקה' }))).toEqual(['שקשוקה של שישי בבוקר']);
    expect(titles(searchRecipes(recipes, { query: 'עו' }))[0]).toBe('עוגת שוקולד בחושה');
    expect(titles(searchRecipes(recipes, { query: 'מרק עוף' }))).toEqual(['מרק עוף צלול']);
  });
  it('finds by ingredient', () => {
    const result = titles(searchRecipes(recipes, { query: 'שמרים' }));
    expect(result).toContain('חלה מתוקה לשבת');
    expect(result).toContain('סופגניות ביתיות לחנוכה');
    expect(result).not.toContain('סלט ישראלי קצוץ דק');
  });
  it('ranks title matches above ingredient matches', () => {
    const result = titles(searchRecipes(recipes, { query: 'שוקולד' }));
    expect(result[0]).toBe('עוגת שוקולד בחושה');
  });
  it('requires all words to match', () => {
    expect(searchRecipes(recipes, { query: 'שמרים קקאו' })).toHaveLength(0);
    expect(searchRecipes(recipes, { query: 'פיצה' })).toHaveLength(0);
  });
  it('filters by category and favorites', () => {
    expect(titles(searchRecipes(recipes, { category: 'soups' }))).toEqual(['מרק עוף צלול']);
    const favs = searchRecipes(recipes, { favoritesOnly: true });
    expect(favs.every((r) => r.favorite)).toBe(true);
    expect(searchRecipes(recipes, { category: 'salads', query: 'שוקולד' })).toHaveLength(0);
  });
  it('finds by category name', () => {
    expect(titles(searchRecipes(recipes, { query: 'קינוחים' }))).toEqual(['עוגת שוקולד בחושה']);
  });
});

describe('family attribution', () => {
  it('finds recipes by who they came from', () => {
    const withFrom = [...recipes, { ...recipes[0], id: 'f', title: 'קציצות', from: 'דודה מזל' }];
    expect(titles(searchRecipes(withFrom, { query: 'מזל' }))).toEqual(['קציצות']);
  });
});

describe('recipesForOccasion', () => {
  it('finds recipes tagged with a holiday or mentioning it', async () => {
    const { recipesForOccasion } = await import('./search');
    expect(titles(recipesForOccasion(recipes, 'hanukkah'))).toEqual(['סופגניות ביתיות לחנוכה']);
    expect(titles(recipesForOccasion(recipes, 'shabbat'))).toContain('חלה מתוקה לשבת');
  });
});

describe('occasion matching uses whole words', () => {
  it('does not treat potatoes as a Rosh Hashana apple', async () => {
    const { recipesForOccasion } = await import('./search');
    const potato = { ...recipes[0], id: 'p', title: 'תפוחי אדמה בתנור', occasions: undefined, story: undefined };
    const honey = { ...recipes[0], id: 'h', title: 'עוגת דבש של סבתא', occasions: undefined, story: undefined };
    const latkes = { ...recipes[0], id: 'l', title: 'לביבות תפוחי אדמה לחנוכה', occasions: undefined, story: undefined };
    expect(recipesForOccasion([potato, honey], 'rosh-hashana').map((r) => r.id)).toEqual(['h']);
    expect(recipesForOccasion([latkes], 'hanukkah').map((r) => r.id)).toEqual(['l']);
  });
});

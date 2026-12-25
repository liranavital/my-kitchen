import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types';
import { COLLECTION } from '../data/recipes';
import { normalizeRecipe } from './recipe';
import { ingredientKey } from './pantry';
import { dayNumber, suggestForToday } from './recommend';

const recipe = (id: string, extra: Partial<Recipe> = {}): Recipe => normalizeRecipe({ id, title: id, prepMinutes: 40, cookMinutes: 40, ...extra }, 1)!;
const list = [recipe('a'), recipe('b'), recipe('c'), recipe('d', { favorite: true })];
const DAY = 86_400_000;
// יום שני רגיל באוקטובר: לא שבת, לא חג, לא קיץ ולא חורף
const plainDay = new Date(2026, 9, 26, 12);
const reasonOf = (recipes: Recipe[], id: string, now = plainDay, have: string[] = []) => suggestForToday(recipes, { now, have, limit: 99 }).find((s) => s.recipe.id === id)!.reason;

describe('suggestForToday', () => {
  it('is stable through the day and changes across days', () => {
    const first = (d: Date) => suggestForToday(list, { now: d })[0].recipe.id;
    expect(first(new Date(2026, 11, 20, 7, 0))).toBe(first(new Date(2026, 11, 20, 23, 30)));
    const twoWeeks = Array.from({ length: 14 }, (_, i) => first(new Date(2026, 11, 20 + i)));
    expect(new Set(twoWeeks).size).toBeGreaterThan(1);
  });

  it('does not lead with the same recipe twice in one week, even an old favourite', () => {
    const favourite = recipe('fav', { favorite: true, prepMinutes: 5, cookMinutes: 5, occasions: ['shabbat'], categories: ['soups'] });
    const book = [favourite, ...Array.from({ length: 8 }, (_, i) => recipe(`r${i}`))];
    for (const sunday of [new Date(2026, 9, 25), new Date(2026, 10, 1), new Date(2027, 0, 10)]) {
      const week = Array.from({ length: 7 }, (_, i) => suggestForToday(book, { now: new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i, 9), limit: 1 })[0].recipe.id);
      expect(new Set(week).size, week.join()).toBe(7);
    }
  });

  it('skips what was cooked in the last three days when possible', () => {
    const cooked = list.map((x) => (x.id === 'b' ? x : { ...x, lastCooked: plainDay.getTime() - DAY }));
    expect(suggestForToday(cooked, { now: plainDay })[0].recipe.id).toBe('b');
  });

  it('handles an empty book, honours the limit and never repeats a recipe', () => {
    expect(suggestForToday([])).toEqual([]);
    expect(suggestForToday(list, { limit: 2 })).toHaveLength(2);
    const all = suggestForToday(list, { limit: 50 }).map((s) => s.recipe.id);
    expect(new Set(all).size).toBe(4);
    expect(all).toHaveLength(4);
  });

  it('counts days by the local clock', () => {
    expect(dayNumber(new Date(2026, 11, 21, 0, 1)) - dayNumber(new Date(2026, 11, 20, 23, 59))).toBe(1);
    // מעבר לשעון קיץ: יום של 23 שעות הוא עדיין יום אחד
    expect(dayNumber(new Date(2026, 2, 28)) - dayNumber(new Date(2026, 2, 27))).toBe(1);
  });
});

describe('סיבות אמיתיות להצעה', () => {
  it('favourites, a long time ago, and quick recipes', () => {
    expect(reasonOf([recipe('x', { favorite: true })], 'x')).toBe('מהאהובים שלך');
    expect(reasonOf([recipe('x', { lastCooked: plainDay.getTime() - 60 * DAY })], 'x')).toBe('מזמן לא הכנת אותו');
    expect(reasonOf([recipe('x', { prepMinutes: 10, cookMinutes: 10 })], 'x')).toBe('מוכן תוך 20 דקות');
    expect(reasonOf([recipe('x')], 'x')).toBe('');
  });

  it('season: soup in winter, salad in summer, and produce at its best', () => {
    const soup = recipe('מרק ירקות', { categories: ['soups'] });
    const salad = recipe('סלט קצוץ', { categories: ['salads'] });
    expect(reasonOf([soup], soup.id, new Date(2026, 0, 12))).toBe('מחמם את הבית בחורף');
    expect(reasonOf([soup], soup.id, new Date(2026, 6, 13))).toBe('');
    expect(reasonOf([salad], salad.id, new Date(2026, 6, 13))).toBe('קליל לימים חמים');
    expect(reasonOf([recipe('x', { ingredients: ['2 חצילים גדולים'] })], 'x', new Date(2026, 6, 13))).toBe('עכשיו העונה של חצילים');
  });

  it('"cold" is a whole word: a morning dish is not a cold one', () => {
    const july = new Date(2026, 6, 13);
    expect(reasonOf([recipe('שקשוקה של שישי בבוקר')], 'שקשוקה של שישי בבוקר', july)).toBe('');
    expect(reasonOf([recipe('עוגה קרה')], 'עוגה קרה', july)).toBe('קליל לימים חמים');
  });

  it('jam is not fruit in season', () => {
    expect(reasonOf([recipe('x', { ingredients: ['1 כוס ריבת תות'] })], 'x', new Date(2026, 0, 12))).toBe('');
    expect(reasonOf([recipe('x', { ingredients: ['1 סלסלת תותים'] })], 'x', new Date(2026, 0, 12))).toBe('עכשיו העונה של תותים');
  });

  it('holidays and Shabbat', () => {
    const latkes = recipe('x', { occasions: ['hanukkah'] });
    expect(reasonOf([latkes], 'x', new Date(2026, 11, 7))).toBe('מתאים לחנוכה');
    expect(reasonOf([recipe('y', { occasions: ['shabbat'] })], 'y', new Date(2026, 9, 30))).toBe('מתאים לשבת');
  });

  it('produce counts only when the dish is about it, and hot soup is not for July', () => {
    const soup = recipe('מרק עוף', { categories: ['soups'], favorite: true, ingredients: ['1 עוף שלם', '4 גזרים', '2 קישואים'] });
    expect(reasonOf([soup], soup.id, new Date(2026, 6, 13))).toBe('מהאהובים שלך');
    expect(suggestForToday([soup, recipe('פסטה', { favorite: true })], { now: new Date(2026, 6, 12) })[0].recipe.id).toBe('פסטה');
  });

  it('after Shabbat is over nothing is "for Shabbat"', () => {
    const challah = recipe('חלה', { occasions: ['shabbat'] });
    expect(reasonOf([challah], challah.id, new Date(2026, 9, 31, 11))).toBe('מתאים לשבת');
    expect(reasonOf([challah], challah.id, new Date(2026, 9, 31, 22))).toBe('');
  });

  it('what she has at home beats everything else', () => {
    const omelette = recipe('x', { ingredients: ['3 ביצים', '1 בצל', 'מלח'] });
    const have = ['ביצים', 'בצל'].map(ingredientKey);
    expect(reasonOf([omelette], 'x', plainDay, have)).toBe('יש לך את כל המצרכים');
    const more = { ...omelette, ingredients: [...omelette.ingredients, '200 גרם פטריות'] };
    expect(reasonOf([more], 'x', plainDay, have)).toBe('חסר לך רק פטריות');
    const best = suggestForToday([...list, omelette], { now: plainDay, have })[0];
    expect(best.recipe.id).toBe('x');
  });
});

describe('ההצעות על הספר האמיתי', () => {
  const book = COLLECTION.map((r) => normalizeRecipe({ ...r }, 1)!);
  // שנה שלמה על כל האוסף: כשתי שניות, ועל מחשב עמוס יותר מברירת המחדל
  it('offers a mix of kinds and rotates through the book during the year', { timeout: 30_000 }, () => {
    const seen = new Set<string>();
    for (let i = 0; i < 365; i += 3) {
      const picks = suggestForToday(book, { now: new Date(2027, 0, 1 + i, 9) });
      expect(new Set(picks.map((p) => p.recipe.categories[0])).size).toBeGreaterThan(1);
      picks.forEach((p) => seen.add(p.recipe.id));
    }
    expect(seen.size).toBeGreaterThan(book.length * 0.6);
  });
});

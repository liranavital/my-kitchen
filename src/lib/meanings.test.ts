import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types';
import { meaningFrom, meaningOf } from './meanings';
import { normalizeRecipe } from './recipe';

const recipe = (r: Partial<Recipe>) => normalizeRecipe({ id: 'x', title: 'מתכון', categories: ['mains'], ...r })!;
const fits = (word: string, r: Partial<Recipe>) => meaningOf(word)!(recipe(r));

describe('מילים של יום-יום', () => {
  it('מתוק הוא קינוח, גם בנקבה, ברבים ועם ו', () => {
    for (const word of ['מתוק', 'מתוקה', 'ומתוק']) {
      expect(fits(word, { categories: ['desserts'] }), word).toBe(true);
      expect(fits(word, { categories: ['soups'] }), word).toBe(false);
    }
  });

  it('קל ומהיר: לפי מה שכתוב, או עד חצי שעה. בלי זמן לא מנחשים', () => {
    expect(fits('מהיר', { prepMinutes: 10, cookMinutes: 20 })).toBe(true);
    expect(fits('מהיר', { prepMinutes: 10, cookMinutes: 40 })).toBe(false);
    expect(fits('מהיר', {})).toBe(false);
    expect(fits('מהיר', { tags: ['מהיר'], cookMinutes: 40 })).toBe(true);
  });

  it('חלבי ובשרי לפי המצרכים. חלב שקדים הוא לא חלב', () => {
    expect(fits('חלבי', { ingredients: ['200 גרם גבינה בולגרית'] })).toBe(true);
    expect(fits('חלבי', { ingredients: ['כוס חלב שקדים'] })).toBe(false);
    expect(fits('בשרי', { ingredients: ['8 כרעי עוף'] })).toBe(true);
    expect(fits('בשרי', { ingredients: ['8 כרעי עוף'], tags: ['פרווה'] })).toBe(false);
  });

  it('חג הוא לא שבת רגילה', () => {
    expect(fits('חג', { occasions: ['shabbat'] })).toBe(false);
    expect(fits('חג', { categories: ['holidays'] })).toBe(true);
  });

  it('מילה רגילה היא לא משמעות, ומילה בדרך מתחילה מאות שלישית', () => {
    expect(meaningOf('עוגה')).toBeUndefined();
    expect(meaningFrom('מת')).toBeUndefined();
    expect(meaningFrom('מתו')!(recipe({ categories: ['desserts'] }))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types';
import { meaningFrom, meaningOf } from './meanings';
import { normalize } from './normalize';
import { normalizeRecipe } from './recipe';
import { fold } from './words';

const recipe = (r: Partial<Recipe>) => normalizeRecipe({ id: 'x', title: 'מתכון', categories: ['mains'], ...r })!;
const fits = (word: string, r: Partial<Recipe>) => meaningOf(fold(normalize(word)))!(recipe(r));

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

  it('כל מילה מבדילה בין מתכון שמתאים למתכון שלא', () => {
    const cases: [word: string, yes: Partial<Recipe>, no: Partial<Recipe>][] = [
      ['חגיגי', { tags: ['לאירוח'] }, { tags: ['קל'] }],
      ['לאורחים', { tags: ['לאירוח'] }, { categories: ['desserts'] }],
      ['לילדים', { tags: ['הילדים אוהבים'] }, {}],
      ['קל', { tags: ['קל'], cookMinutes: 90 }, { cookMinutes: 90 }],
      ['חם', { categories: ['soups'] }, { categories: ['salads'] }],
      ['קר', { categories: ['salads'] }, { categories: ['soups'] }],
      ['בוקר', { title: 'שקשוקה' }, { title: 'קציצות' }],
      ['ערב', { categories: ['salads'], prepMinutes: 15 }, { categories: ['mains'], cookMinutes: 120 }],
      ['ערב', { categories: ['mains'], prepMinutes: 30 }, { categories: ['desserts'], prepMinutes: 15 }],
      ['שישי', { occasions: ['shabbat'] }, {}],
      ['צהריים', { categories: ['mains'] }, { categories: ['desserts'] }],
      ['ראשונה', { categories: ['soups'] }, { categories: ['mains'] }],
      ['כיבוד', { categories: ['desserts'] }, { categories: ['soups'] }],
      ['דג', { ingredients: ['4 נתחי סלמון'] }, { ingredients: ['4 חזה עוף'] }],
      ['צמחוני', { ingredients: ['2 ביצים', '200 גרם גבינה'] }, { ingredients: ['4 נתחי סלמון'] }],
      ['טבעוני', { ingredients: ['כוס עדשים'] }, { ingredients: ['2 ביצים'] }],
      ['טבעוני', { ingredients: ['כוס חלב סויה'] }, { ingredients: ['כף דבש'] }],
      ['לחורף', { categories: ['soups'] }, { categories: ['salads'] }],
      ['לקיץ', { categories: ['salads'] }, { categories: ['soups'] }],
      ['לחולה', { categories: ['soups'] }, { title: 'חלה', categories: ['baking'] }],
      ['לשישי', { occasions: ['shabbat'] }, {}],
    ];
    for (const [word, yes, no] of cases) {
      expect(fits(word, yes), `${word}: כן`).toBe(true);
      expect(fits(word, no), `${word}: לא`).toBe(false);
    }
  });

  it('מתכון בלי מצרכים לא מוצג כצמחוני או טבעוני, כי אי אפשר לדעת', () => {
    for (const word of ['צמחוני', 'טבעוני']) expect(fits(word, { ingredients: [] }), word).toBe(false);
  });

  it('מילה רגילה היא לא משמעות, ומילה בדרך מתחילה מאות שלישית', () => {
    expect(meaningOf('עוגה')).toBeUndefined();
    expect(meaningFrom('מת')).toBeUndefined();
    expect(meaningFrom('מתו')!(recipe({ categories: ['desserts'] }))).toBe(true);
  });
});

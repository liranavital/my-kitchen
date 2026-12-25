import { describe, expect, it } from 'vitest';
import { guessCategories } from './guessCategory';
import { FIXTURES } from '../test/fixtures';

describe('guessCategories', () => {
  it.each([
    ['מרק עוף של שבת', ['soups']],
    ['סלט פסטה קר', ['salads']],
    ['עוגת גזר', ['desserts']],
    ['לחם כוסמין', ['baking']],
    ['פשטידת תירס', ['baking']],
    ['תפוחי אדמה בתנור', ['sides']],
    ['חזה עוף ברוטב שקדים', ['mains']],
    ['עוף בתנור עם תפוחי אדמה', ['mains']],
    ['אפונה עם בשר', ['mains']],
    ['אפונה וגזר', ['sides']],
    ['שעועית ירוקה', ['sides']],
    ['מטבוחה', ['salads']],
    ["פוקצ'ה עם זיתים", ['baking']],
    ['קרם שניט', ['desserts']],
    ['מקלובה', ['mains']],
    ['גפילטע פיש', ['mains', 'holidays']],
    ['לביבות', ['holidays']],
    ['סופגניות ריבה', ['desserts', 'holidays']],
  ])('%s', (title, expected) => expect(guessCategories(title)).toEqual(expected));

  it('looks at the ingredients only when the name does not help', () => {
    expect(guessCategories('המתכון של רותי', ['1 ק"ג כרעי עוף', 'מלח'])).toEqual(['mains']);
    expect(guessCategories('הפתעה', ['2 כוסות קמח', 'כוס סוכר', '100 גרם שוקולד'])).toEqual(['desserts']);
    expect(guessCategories('הפתעה', ['קמח', 'שמרים', 'סוכר'])).toEqual(['baking']);
  });

  it('says nothing when it is not sure', () => {
    expect(guessCategories('הסוד של אמא', ['מים'])).toBeUndefined();
    expect(guessCategories('')).toBeUndefined();
  });

  it('agrees with the main category of familiar recipes', () => {
    for (const r of FIXTURES) expect(guessCategories(r.title, r.ingredients), r.title).toContain(r.categories[0]);
  });
});

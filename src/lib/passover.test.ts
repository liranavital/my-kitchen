import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../data/recipes';
import { FIXTURES } from '../test/fixtures';
import type { Recipe } from '../types';
import { hebrewDate } from './hebcal';
import { hasChametz, isPassover, offerable } from './passover';
import { normalizeRecipe } from './recipe';

const book: Recipe[] = FIXTURES.map((r) => ({ ...r, createdAt: 1, updatedAt: 1 }));
const withLine = (...ingredients: string[]) => normalizeRecipe({ id: 'x', title: 'מתכון', ingredients }, 1)!;
const ids = (list: Recipe[]) => list.map((r) => r.id);

describe('isPassover', () => {
  it('starts two days before and ends with the last day, by the Hebrew calendar', () => {
    // תשפ"ז: ערב פסח ב-21 באפריל 2027
    expect(hebrewDate(new Date(2027, 3, 21))).toEqual({ month: 'Nisan', day: 14 });
    const days = [19, 20, 21, 22, 25, 28, 29].map((d) => isPassover(new Date(2027, 3, d, 10)));
    expect(days).toEqual([false, true, true, true, true, true, false]);
    // תשפ"ו: ערב פסח ב-1 באפריל 2026
    expect([30, 31].map((d) => isPassover(new Date(2026, 2, d)))).toEqual([false, true]);
    expect(isPassover(new Date(2026, 3, 8, 15))).toBe(true);
    expect(isPassover(new Date(2026, 3, 8, 23))).toBe(false); // מחשיך, והחג יצא
    expect(isPassover(new Date(2026, 3, 9))).toBe(false);
  });
});

describe('hasChametz', () => {
  it.each([
    '2 כוסות קמח', '1 ק"ג קמח לבן מנופה', '2 כוסות קמח תופח', '½ כוס פירורי לחם', '1 כף שמרים יבשים', '500 גרם פסטה', '1 כוס אטריות דקות',
    '2 כוסות פתיתים', '500 גרם קוסקוס', '½ כוס בורגול דק', '1 כוס גריסי פנינה', '800 גרם בצק עלים מופשר', '1 כוס סולת', '200 גרם ביסקוויטים טחונים',
    '1 כוס חיטה או גריסים', '¼ כוס רוטב סויה', '1 פחית בירה', 'מלח, פלפל ולחם ישן', '4 פיתות', 'קמח',
  ])('yes: %s', (line) => expect(hasChametz(withLine('2 ביצים', line))).toBe(true));

  it.each([
    '1 כוס קמח מצה', '3 כפות קמח תפוחי אדמה', '1 כוס קמח שקדים', '4 כפות קורנפלור', '1 כוס פירורי מצה', '200 גרם אטריות אורז', '2 כוסות אורז לבן',
    '500 גרם שעועית לבנה', '1 כוס עדשים', '2 כפות מלח', '1 ק"ג לחמניות לפסח', '1 כפית אבקת אפייה', '6 ביצים', '1 כוס חלב',
  ])('no: %s', (line) => expect(hasChametz(withLine('2 ביצים', line))).toBe(false));

  it('a part name is not an ingredient, and without ingredients the name decides', () => {
    expect(hasChametz(withLine('לבצק:', '2 כוסות קמח מצה'))).toBe(false);
    expect(hasChametz(normalizeRecipe({ title: 'לחם של סבתא' }, 1)!)).toBe(true);
    expect(hasChametz(normalizeRecipe({ title: 'סלט של סבתא' }, 1)!)).toBe(false);
  });
});

describe('offerable', () => {
  const seder = new Date(2027, 3, 21, 9);
  it('leaves only what can be cooked on Passover, and everything on other days', () => {
    expect(ids(offerable(book, seder))).toEqual(['seed-shakshuka', 'seed-chicken-soup', 'seed-israeli-salad']);
    expect(offerable(book, new Date(2027, 4, 10))).toEqual(book);
  });
  it('trusts what she marked for Passover herself', () => {
    const cake = { ...book.find((r) => r.id === 'seed-chocolate-cake')!, occasions: ['pesach' as const] };
    expect(ids(offerable([cake], seder))).toEqual([cake.id]);
  });
  it('in the recipes of the app: no bread, cakes or mufleta, but the holiday dishes and rice stay', () => {
    const offered = ids(offerable(COLLECTION.map((r) => normalizeRecipe({ ...r }, 1)!), seder));
    for (const id of ['seed-easy-bread', 'seed-mufleta', 'seed-schnitzel', 'seed-honey-cake', 'seed-ptitim', 'seed-cheesecake']) expect(offered).not.toContain(id);
    for (const id of ['seed-matza-balls', 'seed-charoset', 'seed-leek-patties', 'seed-rice', 'seed-chicken-soup']) expect(offered).toContain(id);
  });
});

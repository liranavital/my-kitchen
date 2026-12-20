import { describe, expect, it } from 'vitest';
import { addToList, aisleOf, groupByAisle, itemLabel, shoppingShareText } from './shopping';
import { splitIngredient } from './ingredientName';

describe('splitIngredient', () => {
  it('separates quantity, unit and name', () => {
    expect(splitIngredient('3 כפות שמן זית')).toEqual({ qty: 3, unit: 'כפות', name: 'שמן זית' });
    expect(splitIngredient('1 בצל בינוני קצוץ')).toEqual({ qty: 1, unit: '', name: 'בצל' });
    expect(splitIngredient('6 עגבניות בשלות מאוד, מגוררות')).toEqual({ qty: 6, unit: '', name: 'עגבניות' });
    expect(splitIngredient('1 ק"ג קמח לבן מנופה').name).toBe('קמח לבן');
    expect(splitIngredient('1 פלפל אדום חתוך לרצועות').name).toBe('פלפל אדום');
    expect(splitIngredient('4 שיני שום פרוסות')).toEqual({ qty: 4, unit: 'שיני', name: 'שום' });
    expect(splitIngredient('2 פרוסות לחם')).toEqual({ qty: 2, unit: 'פרוסות', name: 'לחם' });
    expect(splitIngredient('מלח ופלפל שחור לפי הטעם')).toMatchObject({ qty: null, name: 'מלח ופלפל שחור' });
  });
});

describe('aisleOf', () => {
  it('sorts ingredients into supermarket aisles', () => {
    expect(aisleOf('עגבניות')).toBe('produce');
    expect(aisleOf('פלפל אדום')).toBe('produce');
    expect(aisleOf('פלפל שחור')).toBe('spices');
    expect(aisleOf('שמן זית')).toBe('spices');
    expect(aisleOf('ביצים')).toBe('dairy');
    expect(aisleOf('חזה עוף')).toBe('meat');
    expect(aisleOf('קמח תופח')).toBe('pantry');
    expect(aisleOf('נייר אפייה')).toBe('other');
  });
});

describe('addToList', () => {
  it('merges the same ingredient and unit across recipes', () => {
    let list = addToList([], ['2 כוסות קמח', '3 ביצים'], 'חלה');
    list = addToList(list, ['1 כוס קמח', '2 ביצים', '½ כוס סוכר'], 'עוגה');
    const flour = list.find((i) => i.name === 'קמח')!;
    expect(flour.qty).toBe(3);
    expect(flour.from).toEqual(['חלה', 'עוגה']);
    expect(itemLabel(flour)).toBe('3 כוסות קמח');
    expect(itemLabel(list.find((i) => i.name === 'ביצים')!)).toBe('5 ביצים');
    expect(list).toHaveLength(3);
  });
  it('keeps different units apart and skips water and headers', () => {
    const list = addToList([], ['לבצק:', '200 גרם חמאה', '1 כף חמאה', '1 כוס מים פושרים']);
    expect(list.map(itemLabel)).toEqual(['200 גרם חמאה', '1 כף חמאה']);
  });
  it('keeps the original text when there is no quantity', () => {
    const list = addToList([], ['מלח לפי הטעם']);
    expect(itemLabel(list[0])).toBe('מלח לפי הטעם');
  });
  it('does not merge into an item that was already bought', () => {
    let list = addToList([], ['2 ביצים']);
    list = list.map((i) => ({ ...i, checked: true }));
    list = addToList(list, ['2 ביצים']);
    expect(list).toHaveLength(2);
  });
});

describe('grouping and sharing', () => {
  it('groups by aisle and shares only what is left to buy', () => {
    let list = addToList([], ['2 עגבניות', '1 כף שמן', '3 ביצים']);
    list = list.map((i) => (i.name === 'ביצים' ? { ...i, checked: true } : i));
    expect(groupByAisle(list).map((g) => g.id)).toEqual(['produce', 'dairy', 'spices']);
    const text = shoppingShareText(list);
    expect(text).toContain('☐ 2 עגבניות');
    expect(text).not.toContain('ביצים');
  });
});

describe('measure words without a number', () => {
  it('strips leading measures like "קורט" and "חופן"', async () => {
    const { splitIngredient: split } = await import('./ingredientName');
    expect(split('קורט פלפל שחור').name).toBe('פלפל שחור');
    expect(split('חופן פטרוזיליה קצוצה').name).toBe('פטרוזיליה');
  });
});

import { describe, expect, it } from 'vitest';
import { formatQuantity, parseIngredient, scaleIngredient, scaleIngredients, servingsFactor } from './scale';

describe('formatQuantity', () => {
  it('formats whole numbers and nice fractions', () => {
    expect(formatQuantity(2)).toBe('2');
    expect(formatQuantity(0.5)).toBe('½');
    expect(formatQuantity(1.5)).toBe('1½');
    expect(formatQuantity(0.25)).toBe('¼');
    expect(formatQuantity(1 / 3)).toBe('⅓');
    expect(formatQuantity(2 / 3)).toBe('⅔');
    expect(formatQuantity(2.75)).toBe('2¾');
  });
  it('rounds awkward values sensibly', () => {
    expect(formatQuantity(1.2)).toBe('1.2');
    expect(formatQuantity(333.333)).toBe('333');
    expect(formatQuantity(12.4)).toBe('12');
    expect(formatQuantity(2.98)).toBe('3');
    expect(formatQuantity(0)).toBe('0');
  });
});

describe('parseIngredient', () => {
  it('parses integers, decimals, fractions and mixed numbers', () => {
    expect(parseIngredient('2 כוסות קמח')).toMatchObject({ qty: 2, rest: 'כוסות קמח' });
    expect(parseIngredient('1.5 ק"ג עוף')).toMatchObject({ qty: 1.5, rest: 'ק"ג עוף' });
    expect(parseIngredient('1/2 כפית מלח')).toMatchObject({ qty: 0.5, rest: 'כפית מלח' });
    expect(parseIngredient('1 1/2 כוסות מים')).toMatchObject({ qty: 1.5 });
    expect(parseIngredient('½ כוס סוכר')).toMatchObject({ qty: 0.5, rest: 'כוס סוכר' });
    expect(parseIngredient('1¾ כוסות מים')).toMatchObject({ qty: 1.75 });
  });
  it('parses ranges and approximate prefix', () => {
    expect(parseIngredient('3-4 עגבניות')).toMatchObject({ qty: 3, qtyMax: 4, rest: 'עגבניות' });
    expect(parseIngredient('כ-2 כוסות ציר')).toMatchObject({ qty: 2, prefix: 'כ-' });
  });
  it('parses Hebrew quantity words', () => {
    expect(parseIngredient('חצי כוס שמן')).toMatchObject({ qty: 0.5, rest: 'כוס שמן' });
    expect(parseIngredient('שתי ביצים')).toMatchObject({ qty: 2, rest: 'ביצים' });
    expect(parseIngredient('כוס וחצי סוכר')).toMatchObject({ qty: 1.5, rest: 'כוס סוכר' });
    expect(parseIngredient('2 וחצי כוסות קמח')).toMatchObject({ qty: 2.5, rest: 'כוסות קמח' });
    expect(parseIngredient('ביצה אחת')).toMatchObject({ qty: 1, rest: 'ביצה' });
  });
  it('does not invent quantities', () => {
    expect(parseIngredient('מלח ופלפל לפי הטעם').qty).toBeNull();
    expect(parseIngredient('חציל גדול').qty).toBeNull(); // "חצי" is a prefix of the word, not a quantity
    expect(parseIngredient('שמיר קצוץ').qty).toBeNull();
    expect(parseIngredient('לבצק:').isHeader).toBe(true);
  });
});

describe('scaleIngredient', () => {
  it('returns the original line unchanged at factor 1', () => {
    expect(scaleIngredient('חצי כוס שמן', 1)).toBe('חצי כוס שמן');
  });
  it('doubles and halves quantities', () => {
    expect(scaleIngredient('2 כוסות קמח', 2)).toBe('4 כוסות קמח');
    expect(scaleIngredient('3 ביצים', 0.5)).toBe('1½ ביצים');
    expect(scaleIngredient('1/2 כפית מלח', 2)).toBe('1 כפית מלח');
    expect(scaleIngredient('250 גרם חמאה', 1.5)).toBe('375 גרם חמאה');
    expect(scaleIngredient('3-4 עגבניות', 2)).toBe('6-8 עגבניות');
    expect(scaleIngredient('כ-2 כוסות ציר', 0.5)).toBe('כ-1 כוס ציר');
  });
  it('fixes singular / plural of the unit', () => {
    expect(scaleIngredient('חצי כוס סוכר', 4)).toBe('2 כוסות סוכר');
    expect(scaleIngredient('2 כוסות קמח', 0.5)).toBe('1 כוס קמח');
    expect(scaleIngredient('1 כף שמן', 3)).toBe('3 כפות שמן');
    expect(scaleIngredient('ביצה אחת', 2)).toBe('2 ביצים');
    expect(scaleIngredient('4 שיני שום', 0.25)).toBe('1 שן שום');
    expect(scaleIngredient('כוס וחצי סוכר', 2)).toBe('3 כוסות סוכר');
  });
  it('leaves lines without quantities and headers alone', () => {
    expect(scaleIngredient('מלח לפי הטעם', 2)).toBe('מלח לפי הטעם');
    expect(scaleIngredient('לציפוי:', 3)).toBe('לציפוי:');
  });
  it('scales a whole list', () => {
    expect(scaleIngredients(['1 ק"ג קמח', 'לבצק:', '2 ביצים'], 0.5)).toEqual(['½ ק"ג קמח', 'לבצק:', '1 ביצה']);
  });
});

describe('servingsFactor', () => {
  it('computes the ratio and guards bad input', () => {
    expect(servingsFactor(4, 8)).toBe(2);
    expect(servingsFactor(4, 2)).toBe(0.5);
    expect(servingsFactor(0, 4)).toBe(1);
    expect(servingsFactor(4, 0)).toBe(1);
  });
});

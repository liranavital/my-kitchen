import { describe, expect, it } from 'vitest';
import { isInstruction, mentions, splitIngredient } from './ingredientName';

describe('splitIngredient', () => {
  it.each([
    ['3 כפות שמן זית', 3, 'כפות', 'שמן זית'],
    ['1 בצל בינוני קצוץ', 1, '', 'בצל'],
    ['כוס סוכר', 1, 'כוס', 'סוכר'],
    ['6 עגבניות בשלות מאוד, מגוררות', 6, '', 'עגבניות'],
    ['מלח ופלפל לפי הטעם', null, '', 'מלח ופלפל'],
    ['קורט מלח', null, '', 'מלח'],
    ['500 גרם בשר קצוץ', 500, 'גרם', 'בשר קצוץ'],
    ['2 כוסות קמח (כוסמין)', 2, 'כוסות', 'קמח (כוסמין)'],
    ['2 כוסות קמח (לא חובה)', 2, 'כוסות', 'קמח'],
    ['עוף חתוך ל-8 חלקים', 1, '', 'עוף'],
  ])('%s', (line, qty, unit, name) => {
    expect(splitIngredient(line)).toMatchObject({ qty, unit, name });
  });

  it('שומר את סוף הטווח', () => {
    expect(splitIngredient('2-3 עגבניות')).toMatchObject({ qty: 2, qtyMax: 3, name: 'עגבניות' });
  });

  it('שורה שהיא רק תיאור לא נשארת בלי שם', () => {
    for (const line of ['קצוץ', '2 גדולים', 'מעט']) expect(splitIngredient(line).name, line).not.toBe('');
  });
});

describe('mentions', () => {
  it('תפוח הוא לא תפוח אדמה, ופלפל אדום הוא לא פלפל שחור', () => {
    expect(mentions('קולפים את תפוחי האדמה', 'תפוחים')).toBe(false);
    expect(mentions('קולפים את תפוחי האדמה', 'תפוחי אדמה')).toBe(true);
    expect(mentions('קולפים את התפוחים', 'תפוחים')).toBe(true);
    expect(mentions('מתבלים במלח ופלפל', 'פלפל אדום')).toBe(false);
    expect(mentions('מוסיפים את הפלפל האדום', 'פלפל שחור')).toBe(false);
    expect(mentions('מוסיפים את הפלפל השחור', 'פלפל אדום')).toBe(false);
    expect(mentions('מוסיפים את הפלפל', 'פלפל אדום')).toBe(true);
  });

  it('שם ריק או סימנים בלבד לא מוזכרים בשום מקום', () => {
    for (const name of ['', ' ', '***', 'א']) expect(mentions('מערבבים את הכול', name)).toBe(false);
  });
});

it('הוראה היא לא שם', () => {
  for (const text of ['לפי הטעם', 'לקישוט', 'ל-8 חלקים', 'או קפה']) expect(isInstruction(text)).toBe(true);
  for (const text of ['לימון', 'לחם', 'אורז']) expect(isInstruction(text)).toBe(false);
});

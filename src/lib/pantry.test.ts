import { describe, expect, it } from 'vitest';
import { ingredientKey, isPantryBasic, matchPantry, pantryVocabulary, spokenLabel } from './pantry';
import { FIXTURES } from '../test/fixtures';
import type { Recipe } from '../types';

const recipes: Recipe[] = FIXTURES.map((r) => ({ ...r, createdAt: 0, updatedAt: 0 }));

describe('ingredientKey', () => {
  it('matches singular and plural forms', () => {
    expect(ingredientKey('ביצים')).toBe(ingredientKey('ביצה'));
    expect(ingredientKey('עגבניות')).toBe(ingredientKey('עגבנייה'));
    expect(ingredientKey('שמן זית')).toBe(ingredientKey('שמן'));
  });
});

describe('pantryVocabulary', () => {
  it('lists ingredients from the book, most common first, without staples', () => {
    const vocab = pantryVocabulary(recipes);
    const labels = vocab.map((v) => v.label);
    expect(labels[0]).toBe('ביצה'); // ביצים מופיעות בהכי הרבה מתכונים
    expect(labels).toContain('עגבנייה');
    expect(labels).not.toContain('מלח');
    expect(labels).not.toContain('מים');
  });
});

describe('matchPantry', () => {
  it('ranks recipes by how much of them I already have and lists what is missing', () => {
    const have = ['ביצה', 'עגבנייה', 'בצל', 'שום', 'פלפל אדום'].map(ingredientKey);
    const result = matchPantry(recipes, have);
    expect(result[0].recipe.title).toBe('שקשוקה של שישי בבוקר');
    expect(result[0].missing).toContain('רסק עגבניות');
    expect(result.every((m) => m.have.length > 0)).toBe(true);
  });
  it('returns nothing when nothing is selected', () => {
    expect(matchPantry(recipes, [])).toEqual([]);
  });
});

describe('vocabulary quality', () => {
  it('never offers measures or half of a compound name as an ingredient', () => {
    const labels = pantryVocabulary(recipes).map((v) => v.label);
    for (const bad of ['קורט', 'חופן', 'אבקת', 'גרידת', 'רסק']) expect(labels).not.toContain(bad);
    expect(labels).toContain('גרידת לימון');
    expect(labels).toContain('רסק עגבניות');
    expect(labels).toContain('פטרוזיליה');
  });
  it('keeps compound names apart from their base ingredient', () => {
    expect(ingredientKey('רסק עגבניות')).not.toBe(ingredientKey('עגבניות'));
    expect(ingredientKey('אבקת סוכר')).not.toBe(ingredientKey('סוכר'));
  });
});

describe('review fixes', () => {
  it('treats only real basics as staples (not bell pepper, cream or vanilla sugar)', async () => {
    const { isStapleName } = await import('./pantry');
    for (const s of ['מלח', 'מלח גס', 'פלפל שחור', 'שמן', 'שמן זית', 'סוכר', 'קמח', 'מים', 'מים פושרים']) expect(isStapleName(s), s).toBe(true);
    for (const s of ['פלפל אדום', 'פלפל', 'שמנת', 'שמנת מתוקה', 'סוכר וניל', 'אבקת סוכר', 'קמח תופח', 'מיץ לימון']) expect(isStapleName(s), s).toBe(false);
  });
  it('lists the exact missing ingredient lines (chicken in the soup) and nothing she has', () => {
    const soup = recipes.find((r) => r.id === 'seed-chicken-soup')!;
    const [m] = matchPantry([soup], ['גזר', 'בצל'].map(ingredientKey));
    expect(m.missingLines.some((l) => l.includes('עוף'))).toBe(true);
    expect(m.missingLines.some((l) => l.includes('גזרים'))).toBe(false);
    expect(m.missingLines.some((l) => l.includes('בצלים'))).toBe(false);
    expect(m.missingLines.some((l) => l.includes('מלח'))).toBe(false);
  });
  it('keeps construct-state names whole instead of fragments', () => {
    const labels = pantryVocabulary([
      ...recipes,
      { ...recipes[0], id: 'x', ingredients: ['1 כוס ריבת תות', '1 שורש סלרי', '2 חזה עוף', '1 מיכל שמנת חמוצה'] },
    ]).map((v) => v.label);
    for (const frag of ['ריבת', 'שורש', 'חזה', 'מיכל']) expect(labels).not.toContain(frag);
    expect(labels).toContain('ריבת תות');
    expect(labels).toContain('חזה עוף');
  });
});

describe('מה שיש בבית', () => {
  const book = (ingredients: string[]) => [{ ...recipes[0], id: 'x', ingredients }];
  it('tells potatoes from apples', () => {
    expect(ingredientKey('תפוחי אדמה')).toBe(ingredientKey('תפוח אדמה'));
    expect(ingredientKey('תפוחי עץ')).toBe(ingredientKey('תפוחים'));
    expect(ingredientKey('תפוחי אדמה')).not.toBe(ingredientKey('תפוחי עץ'));
  });
  it('dried spices are never "missing", garlic and nuts are', () => {
    const [m] = matchPantry(book(['3 ביצים', '1 כפית פפריקה', '2 עלי דפנה', '1 כפית שום גבישי', '3 שיני שום', '1 כוס אגוזים']), [ingredientKey('ביצים')]);
    expect(m.missing).toEqual(['שום', 'אגוזים']);
  });
  it('whoever has a lemon has lemon juice', () => {
    const [m] = matchPantry(book(['2 כפות מיץ לימון', '1 כפית גרידת לימון', '2 חלמונים']), ['לימון', 'ביצה'].map(ingredientKey));
    expect(m.missing).toEqual([]);
  });
  it('speaks in plural where it sounds natural', () => {
    expect(['ביצה', 'תפוח אדמה', 'בצל', 'שום'].map(spokenLabel)).toEqual(['ביצים', 'תפוחי אדמה', 'בצל', 'שום']);
  });
});

describe('שמות על הכפתורים', () => {
  const labels = (...ingredients: string[]) => pantryVocabulary([{ ...recipes[0], ingredients }]).map((v) => v.label);

  it('שם מורכב נשאר כמו שאומרים אותו, והשאר ביחיד', () => {
    expect(labels('8 כרעי עוף')).toEqual(['כרעי עוף']);
    expect(labels('1 ק"ג כנפי עוף')).toEqual(['כנפי עוף']);
    expect(labels('5 תפוחי אדמה')).toEqual(['תפוח אדמה']);
    expect(labels('3 בצלים גדולים')).toEqual(['בצל']);
  });
  it('שני כתיבים של עגבנייה הם אותו כפתור', () => {
    expect(ingredientKey('עגבניה')).toBe(ingredientKey('עגבנייה'));
    expect(labels('2 עגבניות', '1 עגבניה', 'עגבנייה בשלה')).toHaveLength(1);
  });
});

describe('מה שתמיד יש בבית', () => {
  it('מזהה שורות של מצרכים בסיסיים', () => {
    for (const line of ['1 כפית מלח', 'מלח ופלפל שחור לפי הטעם', '3 כפות שמן זית', '½ כוס סוכר', '2 כוסות קמח', '1 כוס מים', '1 כפית פפריקה מתוקה', 'קורט פלפל שחור', '2 עלי דפנה', '1 כפית כוסברה טחונה']) expect(isPantryBasic(line), line).toBe(true);
    for (const line of ['1 פלפל אדום', '½ צרור כוסברה', '2 כוסות קמח תופח', '1 כוס סוכר חום', 'שמנת מתוקה', '6 ביצים', '1 כפית סוכר וניל', '4 שיני שום']) expect(isPantryBasic(line), line).toBe(false);
  });
});

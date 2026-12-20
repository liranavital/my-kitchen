import { describe, expect, it } from 'vitest';
import { ingredientKey, matchPantry, pantryVocabulary } from './pantry';
import { SEED_RECIPES } from '../data/seed';
import type { Recipe } from '../types';

const recipes: Recipe[] = SEED_RECIPES.map((r) => ({ ...r, createdAt: 0, updatedAt: 0 }));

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

import { describe, expect, it } from 'vitest';
import { PHOTO, recipe } from '../test/phone';
import { readPast, sameContent, whatDiffers, withPast, type RecipeRecord } from './versions';
import type { Recipe } from '../types';

const OTHER = `${PHOTO}AAAA`;
const now = recipe({ notes: '', image: undefined, ingredients: ['קמח'] });

describe('מה שונה בין שתי גרסאות', () => {
  it('במילים שלה, עם מספר השורות כשחסר משהו', () => {
    expect(whatDiffers({ ...now, ingredients: ['קמח', '3 ביצים', 'סוכר'], notes: 'הסוד' }, now)).toBe('המצרכים (3\u00A0במקום\u00A01), ההערות');
    expect(whatDiffers({ ...now, title: 'אחר', ingredients: ['סולת'], image: PHOTO }, now)).toBe('השם, המצרכים, התמונה');
    expect(whatDiffers({ ...now, servings: 9, story: 'סיפור', tags: ['קל'] }, now)).toBe('המנות והזמנים, הסיפור, הסוג');
  });

  it('לב, יומן בישולים ותאריכים הם לא שינוי בתוכן', () => {
    expect(sameContent({ ...now, favorite: !now.favorite, favoriteAt: 3, cookedCount: 9, lastCooked: 9, updatedAt: 999 }, now)).toBe(true);
  });
});

describe('הגרסאות הקודמות שברשומה', () => {
  /** שומר את הגרסאות זו אחרי זו, כמו בטלפון */
  const saveAll = (versions: Recipe[]) =>
    versions.slice(1).reduce<RecipeRecord>((record, next, i) => withPast(next, versions[i], readPast(record, versions[i]), i + 1), versions[0]);

  it('מהאחרונה לראשונה, וכל אחת עם התמונה שלה', () => {
    const versions = [PHOTO, PHOTO, OTHER, OTHER, undefined].map((image, i) => recipe({ title: `גרסה ${i}`, image }));
    const record = saveAll(versions);
    expect(readPast(record, versions[4])).toEqual([3, 2, 1, 0].map((i) => ({ until: i + 1, recipe: versions[i] })));
    // תמונה שלא השתנתה לא נכתבת שוב
    expect(JSON.stringify(record).split(PHOTO)).toHaveLength(3);
  });

  it('נשארות חמש, ושינוי שהוא לא בתוכן לא תופס מקום', () => {
    const many = Array.from({ length: 9 }, (_, i) => recipe({ title: `גרסה ${i}` }));
    expect(readPast(saveAll(many), many[8]).map((v) => v.recipe.title)).toEqual(['גרסה 7', 'גרסה 6', 'גרסה 5', 'גרסה 4', 'גרסה 3']);
    expect(withPast(recipe({ favorite: false }), recipe({ favorite: true }), [])).not.toHaveProperty('past');
  });

  it('גרסה שחזרה לספר כבר לא "קודמת"', () => {
    const [a, b] = [recipe({ title: 'א' }), recipe({ title: 'ב' })];
    expect(readPast(saveAll([a, b, a]), a).map((v) => v.recipe.title)).toEqual(['ב']);
  });

  it('רשומה בלי גרסאות, או עם זבל במקומן, לא מפילה כלום', () => {
    for (const past of [undefined, null, 'x', [null, 5, { recipe: { title: '' } }]]) expect(readPast({ ...now, past }, now)).toEqual([]);
    expect(readPast(undefined, now)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { PHOTO, recipe } from '../test/phone';
import { readPast, sameContent, whatDiffers, withPast, type RecipeRecord } from './versions';
import type { Recipe } from '../types';

const OTHER = `${PHOTO}AAAA`;
const now = recipe({ notes: '', image: undefined, ingredients: ['קמח'] });

describe('מה שונה בין שתי גרסאות', () => {
  it('במילים שלה, עם מספר השורות כשחסר משהו', () => {
    expect(whatDiffers({ ...now, ingredients: ['קמח', '3 ביצים', 'סוכר'], notes: 'הסוד' }, now)).toBe('היו 3 מצרכים, ועכשיו אחד. שונים גם: ההערות.');
    expect(whatDiffers({ ...now, title: 'אחר', ingredients: ['סולת'], image: PHOTO }, now)).toBe('מה שונה: השם, המצרכים והתמונה.');
    expect(whatDiffers({ ...now, title: 'אחר', notes: 'הסוד' }, now)).toBe('מה שונה: השם וההערות.');
    expect(whatDiffers({ ...now, servings: 9, story: 'סיפור', tags: ['קל'] }, now)).toBe('מה שונה: המנות והזמנים, הסיפור והסוג.');
    const empty = { ...now, ingredients: [], steps: [] };
    expect(whatDiffers({ ...now, steps: ['א', 'ב'] }, empty)).toBe('היה מצרך אחד, ועכשיו אין. היו 2 שלבים, ועכשיו אין.');
    expect(whatDiffers(empty, { ...now, steps: ['א', 'ב'] })).toBe('לא היו מצרכים, ועכשיו אחד. לא היו שלבים, ועכשיו 2.');
  });

  it('לב, יומן בישולים ותאריכים הם לא שינוי בתוכן', () => {
    expect(sameContent({ ...now, favorite: !now.favorite, favoriteAt: 3, cookedCount: 9, lastCooked: 9, updatedAt: 999 }, now)).toBe(true);
    expect(sameContent({ ...now, notes: ' \n' }, now)).toBe(true); // רווח שנשאר בהערות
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
    expect(record).toMatchObject(versions[4]); // והמתכון עצמו שלם
    // תמונה שלא השתנתה לא נכתבת שוב
    expect(JSON.stringify(record).split(PHOTO)).toHaveLength(3);
  });

  it('נשארות חמש, ושינוי שהוא לא בתוכן לא תופס מקום', () => {
    const many = Array.from({ length: 9 }, (_, i) => recipe({ title: `גרסה ${i}` }));
    expect(readPast(saveAll(many), many[8]).map((v) => v.recipe.title)).toEqual(['גרסה 7', 'גרסה 6', 'גרסה 5', 'גרסה 4', 'גרסה 3']);
    expect(withPast(recipe({ favorite: false }), recipe({ favorite: true }), [])).not.toHaveProperty('past');
  });

  const note = (notes: string, rest: Partial<Recipe> = {}) => recipe({ notes, ...rest });
  const notesOf = (all: Recipe[]) => readPast(saveAll(all), all.at(-1)!).map((v) => v.recipe.notes);

  it('הערה שנשמרת שוב ושוב תוך כדי כתיבה היא שינוי אחד', () => {
    expect(notesOf([note(''), note('פחות'), note('פחות סוכר'), note('פחות סוכר, ויותר קינמון')])).toEqual(['']);
  });

  it('הערה שנמחקה או הוחלפה תמיד שמורה', () => {
    expect(notesOf([note(''), note('הסוד של סבתא'), note('')])).toEqual(['הסוד של סבתא']);
    expect(notesOf([note('א'), note('הסוד של סבתא'), note('משהו אחר')])).toEqual(['הסוד של סבתא', 'א']);
  });

  it('הרבה תיקוני הערות לא דוחקים החוצה את הגרסה עם המצרכים', () => {
    const good = note('0', { ingredients: ['קמח', 'סוכר', 'ביצים'] });
    const many = Array.from({ length: 12 }, (_, i) => note(`${i}`, { ingredients: ['קמח'] }));
    const past = readPast(saveAll([good, ...many]), many[11]).map((v) => v.recipe);
    expect(past).toHaveLength(5);
    expect(past.map((r) => r.ingredients.length)).toEqual([1, 1, 1, 1, 3]);
    expect(past[0].notes).toBe('10');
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

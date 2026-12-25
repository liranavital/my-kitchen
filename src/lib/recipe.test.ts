import { describe, expect, it } from 'vitest';
import { draftHasContent, draftToRecipe, isOnlyPhoto, keepDiary, normalizeDraft, normalizeRecipe, normalizeSource, normalizeTags } from './recipe';
import { FIXTURES } from '../test/fixtures';
import type { Recipe } from '../types';

const NOW = 1_700_000_000_000;
const soup: Recipe = { ...FIXTURES.find((r) => r.id === 'seed-chicken-soup')!, createdAt: 5, updatedAt: 9 };

describe('normalizeRecipe', () => {
  it('keeps a current recipe exactly as it is', () => {
    expect(normalizeRecipe(soup)).toEqual(soup);
  });

  it('גם "אחד" הוא מספר, והתאריך של הלב לא נעלם', () => {
    const one: Recipe = { ...soup, servings: 1, prepMinutes: 1, cookMinutes: 1, cookedCount: 1, lastCooked: 77, favorite: false, favoriteAt: 50, updatedAt: 60 };
    expect(normalizeRecipe(one)).toEqual(one);
    expect(normalizeRecipe({ ...soup, servings: -2, prepMinutes: Infinity, cookMinutes: -5 })).toMatchObject({ servings: 4, prepMinutes: 0, cookMinutes: 0 });
  });

  it('upgrades a recipe saved by version 1 (category, secretNotes) without losing anything', () => {
    const { categories: _c, tags: _t, notes, ...rest } = soup;
    const old = { ...rest, category: 'soups', secretNotes: notes, cookedCount: 4, lastCooked: 77, image: 'data:image/jpeg;base64,AA' };
    const up = normalizeRecipe(old)!;
    expect(up.categories).toEqual(['soups']);
    expect(up.tags).toEqual([]);
    expect(up.notes).toBe(notes);
    expect(up.cookedCount).toBe(4);
    expect(up.lastCooked).toBe(77);
    expect(up.image).toBe('data:image/jpeg;base64,AA');
    expect(up.ingredients).toEqual(soup.ingredients);
  });

  it('repairs broken fields instead of rejecting the recipe', () => {
    const r = normalizeRecipe(
      { title: ' עוגה ', categories: ['nope', 'desserts', 'desserts'], servings: 0, prepMinutes: 'x', ingredients: [' 2 ביצים ', '', null, 3], steps: 'no', favorite: 'yes', image: 'https://evil.example/x.png' },
      NOW,
    )!;
    expect(r.title).toBe('עוגה');
    expect(r.categories).toEqual(['desserts']);
    expect(r.servings).toBe(4);
    expect(r.prepMinutes).toBe(0);
    expect(r.ingredients).toEqual(['2 ביצים', '3']);
    expect(r.steps).toEqual([]);
    expect(r.favorite).toBe(false);
    expect(r.image).toBeUndefined();
    expect(r.id).toBeTruthy();
    expect(r.createdAt).toBe(NOW);
  });

  it('replaces an id that collides with what every object has', () => {
    for (const id of ['__proto__', 'constructor', 'toString']) expect(normalizeRecipe({ title: 'א', id })!.id in {}).toBe(false);
  });

  it('gives up only when there is not even a name', () => {
    for (const bad of [null, undefined, 7, 'x', [], {}, { title: '  ' }]) expect(normalizeRecipe(bad)).toBeNull();
  });
});

describe('normalizeDraft', () => {
  it('משאיר מתכון באמצע כתיבה כמו שהוא, גם בלי שם ובלי סוג', () => {
    const draft = { title: '', categories: [], ingredients: ['3 ביצים'], notes: 'שורה\n שנייה', tags: ['קל'], prepMinutes: 0 };
    expect(normalizeDraft(draft)).toEqual(draft);
    // בתיקון של מתכון קיים יש רק מה שהשתנה, ושדה שהתרוקן הוא שינוי
    expect(normalizeDraft({ notes: '', servings: 6 })).toEqual({ notes: '', servings: 6 });
    // מה שכבר בחרה נשאר: הסוג, וגם "לא יודעת כמה מנות"
    const chosen = { title: 'א', categories: ['soups'], servingsGuessed: true };
    expect(normalizeDraft(chosen)).toEqual(chosen);
  });

  it('עובר באותו שער כמו מתכון', () => {
    const bad = { title: 7, image: 'javascript:alert(1)', source: { url: 'javascript:alert(1)' }, steps: [null, ' לערבב '], categories: ['nope'], favorite: true, id: 'x', evil: 1 };
    expect(normalizeDraft(bad)).toEqual({ title: '', image: undefined, source: undefined, steps: ['לערבב'], categories: [] });
    for (const nothing of [null, 'x', 5, []]) expect(normalizeDraft(nothing)).toBeNull();
  });
});

describe('keepDiary', () => {
  const heart = (favorite: boolean, favoriteAt?: number): Recipe => ({ ...soup, favorite, favoriteAt });
  it('בלב קובעת הלחיצה האחרונה שלה', () => {
    expect(keepDiary(heart(false, 9), heart(true, 5))).toMatchObject({ favorite: false, favoriteAt: 9 });
    expect(keepDiary(heart(false, 5), heart(true, 9))).toMatchObject({ favorite: true, favoriteAt: 9 });
    expect(keepDiary(heart(true), heart(false, 1))).toMatchObject({ favorite: false, favoriteAt: 1 });
  });
  it('כשאי אפשר לדעת, הלב נשאר', () => {
    expect(keepDiary(heart(false), heart(true)).favorite).toBe(true);
    expect(keepDiary(heart(true), heart(false)).favorite).toBe(true);
  });
});

describe('normalizeSource', () => {
  it('accepts only web addresses, and names the site', () => {
    expect(normalizeSource({ url: 'https://www.example.co.il/cake' })).toEqual({ url: 'https://www.example.co.il/cake', site: 'example.co.il' });
    expect(normalizeSource({ url: 'https://example.com/a', site: 'האתר' })?.site).toBe('האתר');
    expect(normalizeSource({ url: 'http://example.com/a' })?.url).toBe('http://example.com/a');
    for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'שלום', '', undefined]) expect(normalizeSource({ url: bad })).toBeUndefined();
  });
});

describe('כמה מנות יוצאות', () => {
  it('זוכרים אם זה נכתב, או שזה רק בסיס לחישוב', () => {
    const guessed = normalizeRecipe({ title: 'עוגיות' }, NOW)!;
    expect(guessed).toMatchObject({ servings: 4, servingsGuessed: true });
    expect(normalizeRecipe(guessed, NOW)).toEqual(guessed);
    expect(normalizeRecipe({ title: 'עוגיות', servings: 4 }, NOW)!.servingsGuessed).toBeUndefined();
  });
  it('היא כתבה מספר, או מחקה אותו', () => {
    const guessed = normalizeRecipe({ title: 'עוגיות' }, NOW)!;
    const saved = (edits: unknown, existing: Recipe) => draftToRecipe(normalizeDraft(edits)!, existing, NOW)!;
    // כתבה 4, בדיוק כמו הבסיס: רק הסימן השתנה
    const written = saved({ servingsGuessed: undefined }, guessed);
    expect(written.servings).toBe(4);
    expect(written.servingsGuessed).toBeUndefined();
    expect(saved({ servings: 30, servingsGuessed: undefined }, guessed)).toMatchObject({ servings: 30, servingsGuessed: undefined });
    expect(saved({ servings: undefined, servingsGuessed: true }, { ...soup, servings: 8 })).toMatchObject({ servings: 4, servingsGuessed: true });
    expect(saved({ notes: 'טעים' }, guessed).servingsGuessed).toBe(true);
  });
});

describe('normalizeTags', () => {
  it('trims, removes # and duplicates', () => {
    expect(normalizeTags([' מהיר', '#מהיר', 'הילדים  אוהבים', ''])).toEqual(['מהיר', 'הילדים אוהבים']);
  });
});

describe('drafts', () => {
  it('turns a draft into a new recipe', () => {
    const r = draftToRecipe({ title: 'קציצות', ingredients: ['בשר'] }, undefined, NOW)!;
    expect(r).toMatchObject({ title: 'קציצות', categories: ['mains'], favorite: false, createdAt: NOW, updatedAt: NOW });
  });
  it('editing keeps the id, the cooking diary and the creation date', () => {
    const existing: Recipe = { ...soup, cookedCount: 3, lastCooked: 50, image: 'data:image/png;base64,AA' };
    const r = draftToRecipe({ title: 'מרק חדש', image: undefined }, existing, NOW)!;
    expect(r).toMatchObject({ id: soup.id, title: 'מרק חדש', cookedCount: 3, lastCooked: 50, createdAt: 5, updatedAt: NOW, notes: soup.notes });
    expect(r.image).toBeUndefined();
  });
  it('a draft that waited a while does not undo a heart or a cooking that happened meanwhile', () => {
    const existing: Recipe = { ...soup, favorite: true, cookedCount: 5, lastCooked: 90 };
    const stale = { ...soup, title: 'מרק ערוך', favorite: false, cookedCount: 2, lastCooked: 10, createdAt: 1 };
    expect(draftToRecipe(stale, existing, NOW)).toMatchObject({ title: 'מרק ערוך', favorite: true, cookedCount: 5, lastCooked: 90, createdAt: 5, updatedAt: NOW });
    expect(draftToRecipe({ title: 'חדש', favorite: true }, undefined, NOW)!.favorite).toBe(true);
  });
  it('files a recipe by its name until she picks a type herself', () => {
    const kinds = (draft: Parameters<typeof draftToRecipe>[0], existing?: Recipe) => draftToRecipe(draft, existing, NOW)!.categories;
    expect(kinds({ title: 'עוגת תפוחים', categories: [] })).toEqual(['desserts']);
    expect(kinds({ title: 'עוגת תפוחים', categories: ['holidays'] })).toEqual(['holidays']);
    expect(kinds({ title: 'הסוד של רותי' })).toEqual(['mains']);
    // שינוי שם לא מעביר מתכון שכבר בספר
    expect(kinds({ title: 'עוגת מרק' }, soup)).toEqual(soup.categories);
  });
  it('knows an empty draft', () => {
    expect(draftHasContent({})).toBe(false);
    expect(draftHasContent({ title: ' ', ingredients: ['', ' '], categories: ['soups'] })).toBe(false);
    expect(draftHasContent({ ingredients: ['', 'קמח'] })).toBe(true);
  });
  it('כל דבר אחד שכתבה או צילמה מספיק כדי שהמתכון יחכה לה', () => {
    for (const only of [{ title: 'עוגה' }, { ingredients: ['קמח'] }, { steps: ['', 'אופים'] }, { notes: 'הסוד' }, { story: 'של סבתא' }, { image: 'data:image/jpeg;base64,AA' }]) expect(draftHasContent(only), Object.keys(only)[0]).toBe(true);
    expect(draftHasContent({ steps: [' '], notes: ' ', story: '\n' })).toBe(false);
  });
});

it('isOnlyPhoto: צילום של דף, בלי מצרכים ובלי הכנה', () => {
  const image = 'data:image/jpeg;base64,AA';
  expect(isOnlyPhoto({ image, ingredients: [], steps: [] })).toBe(true);
  expect(isOnlyPhoto({ image, ingredients: ['2 ביצים'], steps: [] })).toBe(false);
  expect(isOnlyPhoto({ image, ingredients: [], steps: ['אופים'] })).toBe(false);
  expect(isOnlyPhoto({ ingredients: [], steps: [] })).toBe(false);
});

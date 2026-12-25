import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../data/recipes';
import { cookFromHome, homeItems } from './basics';
import { normalizeRecipe } from './recipe';

const recipe = (title: string, ingredients: string[]) => normalizeRecipe({ id: title, title, ingredients }, 1)!;
const starter = COLLECTION.filter((r) => r.starter).map((r) => normalizeRecipe({ ...r }, 1)!);
const all = COLLECTION.map((r) => normalizeRecipe({ ...r }, 1)!);
const firstOf = (recipes: typeof all) => homeItems(recipes).filter((i) => i.first).map((i) => i.label);
/** כמו שהמסך עושה: סימון אחד מכסה את כל השמות של המצרך */
const marked = (recipes: typeof all, ...labels: string[]) => homeItems(recipes).filter((i) => labels.includes(i.label)).flatMap((i) => i.keys);

describe('homeItems', () => {
  it('everyday basics first, in a fixed order', () => {
    expect(firstOf(starter)).toEqual(['ביצים', 'תפוחי אדמה', 'בצל', 'עגבניות', 'עוף', 'בשר', 'אורז', 'חלב', 'גזר', 'קישואים', 'שום', 'לימון']);
    expect(firstOf(all)).toEqual(['ביצים', 'תפוחי אדמה', 'בצל', 'עגבניות', 'עוף', 'בשר', 'אורז', 'פסטה', 'גבינה', 'חלב', 'גזר', 'קישואים']);
  });
  it('the order does not depend on which recipes are in the book', () => {
    expect(firstOf([...all].reverse())).toEqual(firstOf(all));
    const few = [recipe('חביתה', ['1 בצל', '3 ביצים', '1 כוס חלב'])];
    expect(firstOf(few)).toEqual(['ביצים', 'בצל', 'חלב']);
  });
  it('leaves out what nobody checks in the fridge, and parts of an ingredient', () => {
    const labels = homeItems(all).map((i) => i.label);
    for (const odd of ['סודה', 'גרידת לימון', 'מיץ לימון', 'תמצית וניל', 'חלמונים', 'אבקת אפייה', 'שומשום', 'קרח', 'מי ורדים', 'כרעי עוף', 'שניצלים']) expect(labels).not.toContain(odd);
    expect(labels).toContain('שמרים');
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('cookFromHome', () => {
  const shakshuka = recipe('שקשוקה', ['6 ביצים', '1 בצל', '4 עגבניות', '3 שיני שום', '1 פלפל אדום']);
  const schnitzel = recipe('שניצל', ['8 שניצלים', '2 ביצים', 'מלח']);
  const lemonCake = recipe('עוגת לימון', ['3 ביצים', '1 לימון', '1 כפית אבקת אפייה', '1 כוס חלב']);
  const stew = recipe('תבשיל', ['1 בצל', '1 ק"ג בשר בקר', '3 גזרים', '2 כוסות עדשים', '1 דלעת', '2 בטטות']);
  const book = [stew, shakshuka, lemonCake, schnitzel];
  const cook = (...labels: string[]) => cookFromHome(book, marked(book, ...labels));

  it('"chicken" is every cut of it, and small things are only mentioned', () => {
    expect(cook('ביצים', 'עוף').matches[0]).toMatchObject({ recipe: { title: 'שניצל' }, missing: [], check: [] });
    const cake = cook('ביצים', 'לימון', 'חלב').matches[0];
    expect(cake).toMatchObject({ recipe: { title: 'עוגת לימון' }, missing: [], missingLines: [], check: ['אבקת אפייה'] });
  });
  it('only recipes that miss up to three things, the closest first', () => {
    const { matches, close } = cook('ביצים', 'בצל');
    expect(close).toBe(true);
    expect(matches.map((m) => [m.recipe.title, m.missing.length])).toEqual([['שניצל', 1], ['עוגת לימון', 2], ['שקשוקה', 3]]);
    expect(matches[2].missingLines).toEqual(['4 עגבניות', '3 שיני שום', '1 פלפל אדום']);
  });
  it('when nothing is close: the three closest, and it says so', () => {
    const { matches, close } = cookFromHome([stew], marked([stew], 'בצל'));
    expect(close).toBe(false);
    expect(matches.map((m) => m.recipe.title)).toEqual(['תבשיל']);
    expect(cookFromHome(all, marked(all, 'ברוקולי')).matches.length).toBeLessThanOrEqual(3);
  });
  it('nothing marked, nothing offered', () => expect(cookFromHome(book, []).matches).toEqual([]));
});

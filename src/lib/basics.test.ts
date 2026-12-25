import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../data/recipes';
import { cookFromHome, homeItems, withIdeaItems } from './basics';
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

describe('withIdeaItems', () => {
  it('adds what only the ideas use, marked as such, and never doubles or reorders what the book has', () => {
    const book = homeItems([recipe('חביתה', ['1 בצל', '3 ביצים'])]);
    const more = withIdeaItems(book, [recipe('סלט חצילים', ['2 חצילים', '1 בצל']), recipe('עוגת תמרים', ['כוס תמרים', '2 ביצים'])]);
    expect(more.slice(0, book.length)).toEqual(book);
    expect(more.slice(book.length).map((i) => [i.label, i.first, i.idea])).toEqual([['חצילים', false, true], ['תמר', false, true]]);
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
  it('only recipes that miss up to three things, first what uses more of what she has', () => {
    const { matches, close } = cook('ביצים', 'בצל');
    expect(close).toBe(true);
    expect(matches.map((m) => [m.recipe.title, m.missing.length])).toEqual([['שניצל', 1], ['שקשוקה', 3], ['עוגת לימון', 2]]);
    expect(matches[1].missingLines).toEqual(['4 עגבניות', '3 שיני שום', '1 פלפל אדום']);
    expect(matches[1].check).toEqual([]); // מה שחסר נאמר פעם אחת, ולא גם "כדאי לבדוק"
  });
  it('eggs, tomatoes and onion are shakshuka, even if a challah misses only the yeast', () => {
    const challah = recipe('חלה', ['1 ק"ג קמח', '2 ביצים', '1 כף שמרים']);
    const omelette = recipe('חביתה', ['2 ביצים', 'מלח']);
    const kitchen = [challah, shakshuka, omelette];
    expect(cookFromHome(kitchen, marked(kitchen, 'ביצים', 'עגבניות', 'בצל')).matches.map((m) => m.recipe.title)).toEqual(['חביתה', 'שקשוקה', 'חלה']);
  });
  it('a garnish is worth checking, but it is not missing', () => {
    const soup = recipe('מרק', ['3 גזרים', '1 בצל', 'פטרוזיליה קצוצה לקישוט', 'שמנת חמוצה להגשה']);
    const [match] = cookFromHome([soup], marked([soup], 'גזר', 'בצל')).matches;
    expect(match).toMatchObject({ missing: [], missingLines: [], check: ['פטרוזיליה', 'שמנת חמוצה'] });
    for (const how of ['לפיזור', '(רשות)', '(לא חובה)', '(אופציונלי)', 'אם רוצים', 'אם יש']) {
      const salad = recipe('סלט', ['3 גזרים', `50 גרם צימוקים ${how}`]);
      expect(cookFromHome([salad], marked([salad], 'גזר')).matches[0].missing, how).toEqual([]);
    }
  });
  it('when nothing is close: the three closest, and it says so', () => {
    const { matches, close } = cookFromHome([stew], marked([stew], 'בצל'));
    expect(close).toBe(false);
    expect(matches.map((m) => m.recipe.title)).toEqual(['תבשיל']);
    expect(cookFromHome(all, marked(all, 'ברוקולי')).matches.length).toBeLessThanOrEqual(3);
  });
  it('nothing marked, nothing offered', () => expect(cookFromHome(book, []).matches).toEqual([]));

  it('the main thing she has beats a recipe that only shares the milk', () => {
    const doughnuts = recipe('סופגניות', ['500 גרם קמח', '1 כוס חלב', '1 כף שמרים']);
    const soup = recipe('מרק ירקות', ['2 קישואים', '3 גזרים', '1 בצל', '1 כרוב']);
    const quiche = recipe('פשטידת קישואים', ['5 קישואים', '3 ביצים', '1 בצל', '200 גרם גבינה']);
    const kitchen = [doughnuts, soup, quiche];
    const { matches } = cookFromHome(kitchen, marked(kitchen, 'קישואים', 'חלב'));
    expect(matches.map((m) => [m.recipe.title, m.main])).toEqual([['פשטידת קישואים', true], ['מרק ירקות', true], ['סופגניות', false]]);
    // רק חלב: אין דבר עיקרי, וגם זה בסדר
    expect(cookFromHome(kitchen, marked(kitchen, 'חלב')).matches[0].recipe.title).toBe('סופגניות');
  });
  it('when everything is far, sharing only the milk is no reason to offer it', () => {
    const doughnuts = recipe('סופגניות', ['1 כוס חלב', '1 כף שמרים', '50 גרם חמאה', '1 כוס ריבת תות', '2 חלמונים']);
    const soup = recipe('מרק ירקות', ['2 קישואים', '3 גזרים', '1 בצל', '1 כרוב', '1 דלעת', '1 שורש סלרי']);
    const { matches, close } = cookFromHome([doughnuts, soup], marked([doughnuts, soup], 'קישואים', 'חלב'));
    expect(close).toBe(false);
    expect(matches.map((m) => m.recipe.title)).toEqual(['מרק ירקות']);
  });
});

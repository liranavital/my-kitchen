import { describe, expect, it } from 'vitest';
import { findRecipes, normalize, searchRecipes, textMatches } from './search';
import { FIXTURES } from '../test/fixtures';
import type { Recipe } from '../types';

const recipes: Recipe[] = FIXTURES.map((r, i) => ({ ...r, createdAt: i, updatedAt: i }));
const titles = (list: Recipe[]) => list.map((r) => r.title);

describe('normalize', () => {
  it('removes niqqud, unifies final letters and quotes', () => {
    expect(normalize('שָׁלוֹם')).toBe('שלומ');
    expect(normalize('ק"ג')).toBe('קג');
    expect(normalize('  עוף   ממולא ')).toBe('עופ ממולא');
    expect(normalize('Chocolate')).toBe('chocolate');
  });
});

describe('searchRecipes', () => {
  it('returns everything for an empty query, favorites first', () => {
    const all = searchRecipes(recipes, { query: '' });
    expect(all).toHaveLength(recipes.length);
    expect(all[0].favorite).toBe(true);
  });
  it('בלי חיפוש: האהובים קודם, ובכל קבוצה מה שנגעה בו לאחרונה', () => {
    const list = [['ישן', false, 1], ['חדש', false, 9], ['אהוב ישן', true, 2], ['אהוב חדש', true, 5]].map(([title, favorite, updatedAt]) => ({ ...recipes[0], id: String(title), title, favorite, updatedAt }) as Recipe);
    expect(titles(searchRecipes(list, { query: '' }))).toEqual(['אהוב חדש', 'אהוב ישן', 'חדש', 'ישן']);
  });
  it('finds by recipe name, including partial typing', () => {
    expect(titles(searchRecipes(recipes, { query: 'שקשוקה' }))).toEqual(['שקשוקה של שישי בבוקר']);
    expect(titles(searchRecipes(recipes, { query: 'עו' }))[0]).toBe('עוגת שוקולד בחושה');
    expect(titles(searchRecipes(recipes, { query: 'מרק עוף' }))).toEqual(['מרק עוף צלול']);
  });
  it('finds by ingredient', () => {
    const result = titles(searchRecipes(recipes, { query: 'שמרים' }));
    expect(result).toContain('חלה מתוקה לשבת');
    expect(result).toContain('סופגניות ביתיות לחנוכה');
    expect(result).not.toContain('סלט ישראלי קצוץ דק');
  });
  it('ranks title matches above ingredient matches', () => {
    const result = titles(searchRecipes(recipes, { query: 'שוקולד' }));
    expect(result[0]).toBe('עוגת שוקולד בחושה');
  });
  it('requires all words to match', () => {
    expect(searchRecipes(recipes, { query: 'שמרים קקאו' })).toHaveLength(0);
    expect(searchRecipes(recipes, { query: 'פיצה' })).toHaveLength(0);
  });
  it('filters by category and favorites', () => {
    expect(titles(searchRecipes(recipes, { category: 'soups' }))).toEqual(['מרק עוף צלול']);
    const favs = searchRecipes(recipes, { favoritesOnly: true });
    expect(favs.every((r) => r.favorite)).toBe(true);
    expect(searchRecipes(recipes, { category: 'salads', query: 'שוקולד' })).toHaveLength(0);
  });
  it('finds by category name', () => {
    expect(titles(searchRecipes(recipes, { query: 'קינוחים' }))).toEqual(['עוגת שוקולד בחושה']);
  });
});

describe('family attribution', () => {
  it('finds recipes by who they came from', () => {
    const withFrom = [...recipes, { ...recipes[0], id: 'f', title: 'קציצות', from: 'דודה מזל' }];
    expect(titles(searchRecipes(withFrom, { query: 'מזל' }))).toEqual(['קציצות']);
  });
});

describe('recipesForOccasion', () => {
  it('finds recipes tagged with a holiday or mentioning it', async () => {
    const { recipesForOccasion } = await import('./search');
    expect(titles(recipesForOccasion(recipes, 'hanukkah'))).toEqual(['סופגניות ביתיות לחנוכה']);
    expect(titles(recipesForOccasion(recipes, 'shabbat'))).toContain('חלה מתוקה לשבת');
  });
});

describe('occasion matching uses whole words', () => {
  it('does not treat potatoes as a Rosh Hashana apple', async () => {
    const { recipesForOccasion } = await import('./search');
    const potato = { ...recipes[0], id: 'p', title: 'תפוחי אדמה בתנור', occasions: undefined, story: undefined };
    const honey = { ...recipes[0], id: 'h', title: 'עוגת דבש של סבתא', occasions: undefined, story: undefined };
    const latkes = { ...recipes[0], id: 'l', title: 'לביבות תפוחי אדמה לחנוכה', occasions: undefined, story: undefined };
    expect(recipesForOccasion([potato, honey], 'rosh-hashana').map((r) => r.id)).toEqual(['h']);
    expect(recipesForOccasion([latkes], 'hanukkah').map((r) => r.id)).toEqual(['l']);
  });
});

/** הספר מהבדיקות, ועוד כמה מתכונים כמו שיש אצלה */
const more = (id: string, title: string, extra: Partial<Recipe> = {}): Recipe => ({ ...recipes[2], id, title, categories: ['mains'], tags: [], ingredients: [], steps: [], notes: '', favorite: false, prepMinutes: 40, cookMinutes: 40, createdAt: 0, updatedAt: 0, ...extra });
const book: Recipe[] = [
  ...recipes,
  more('meatballs', 'קציצות ברוטב עגבניות', { tags: ['בשרי', 'הילדים אוהבים'], ingredients: ['700 גרם בשר בקר טחון', '1 בצל קצוץ', '1 כפית פפריקה מתוקה'] }),
  more('cookies', "עוגיות שוקולד צ'יפס", { categories: ['desserts'], tags: ['חלבי', 'קל'], ingredients: ['200 גרם חמאה', '200 גרם שוקולד'] }),
  more('schnitzel', 'שניצל פריך', { ingredients: ['8 שניצלים דקים מחזה עוף', '1 כפית פפריקה מתוקה', '2 בצלים קצוצים'], notes: 'הכי טוב עם פירה' }),
  more('potatoes', 'תפוחי אדמה פריכים בתנור', { categories: ['sides'], ingredients: ['1.5 ק"ג תפוחי אדמה', '3 כפות שמן זית'] }),
  more('rice', 'אורז לבן', { categories: ['sides'], prepMinutes: 5, cookMinutes: 20, ingredients: ['2 כוסות אורז'], steps: ['מגישים ליד עוף או קציצות.'] }),
];
const found = (query: string) => titles(findRecipes(book, query).recipes);
const how = (query: string) => findRecipes(book, query).how;

describe('ordinary words', () => {
  it.each([
    ['עוגות', ['עוגת שוקולד בחושה']],
    ['עוגה', ['עוגת שוקולד בחושה']],
    ['קציצה', ['קציצות ברוטב עגבניות']],
    ['עוגיה', ["עוגיות שוקולד צ'יפס"]],
    ['עוגייה', ["עוגיות שוקולד צ'יפס"]],
    ['שקשוקא', ['שקשוקה של שישי בבוקר']],
    ['סופגניה', ['סופגניות ביתיות לחנוכה']],
    ['שניצלים', ['שניצל פריך']],
    ['חלות', ['חלה מתוקה לשבת']],
    ['מתכון למרק עוף', ['מרק עוף צלול']],
    ['משהו עם שוקולד', ['עוגת שוקולד בחושה', "עוגיות שוקולד צ'יפס"]],
    ['תנור', ['תפוחי אדמה פריכים בתנור']],
  ])('%s: singular, plural, spelling and filler words', (query, expected) => {
    expect(found(query)).toEqual(expected);
    expect(how(query)).toBe('exact');
  });

  it.each([
    ['שקולד', 'עוגת שוקולד בחושה'], // אות חסרה
    ['שוקולאד', 'עוגת שוקולד בחושה'], // אות מיותרת
    ['קצצות', 'קציצות ברוטב עגבניות'],
    ['קצצה', 'קציצות ברוטב עגבניות'], // גם אות חסרה וגם ביחיד
    ['סניצל', 'שניצל פריך'], // נשמע אותו דבר
    ['ארוז', 'אורז לבן'], // שתי אותיות שהתחלפו
    ['שקשוטה', 'שקשוקה של שישי בבוקר'], // אות שגויה
    ['עוגת שקולד', 'עוגת שוקולד בחושה'],
  ])('%s: one slip still finds the dish', (query, first) => {
    expect(found(query)[0]).toBe(first);
    expect(how(query)).toBe('slip');
  });

  it('a slip is only for long words, and only when nothing matches', () => {
    expect(found('עוף')).toEqual(['מרק עוף צלול', 'שניצל פריך']); // לא "עוגה", ולא אורז שמגישים ליד עוף
    expect(found('חלב')).not.toContain('חלה מתוקה לשבת');
    expect(found('דג')).toEqual([]);
    expect(found('סושי')).toEqual([]);
    expect(found('שמרים קקאו')).toEqual([]);
    expect(how('שוקולד')).toBe('exact');
  });

  it('look-alike words stay apart', () => {
    expect(found('זיתים')).toEqual([]); // שמן זית הוא לא זיתים
    expect(found('שמן זית')).toContain('תפוחי אדמה פריכים בתנור');
    expect(found('צלי')).toEqual([]); // לא בצלים
    expect(found('שמנת')).toEqual(['עוגת שוקולד בחושה']); // לא שמן
    const apples = more('apples', 'עוגת תפוחים', { categories: ['desserts'] });
    expect(titles(findRecipes([...book, apples], 'תפוחים').recipes)).toEqual(['עוגת תפוחים']);
    expect(titles(findRecipes([...book, apples], 'תפוח אדמה').recipes)).toEqual(['תפוחי אדמה פריכים בתנור']);
  });

  it('exact names come first', () => {
    const plain = more('plain', 'שניצל', { updatedAt: -5 });
    expect(titles(findRecipes([...book, plain], 'שניצל').recipes)[0]).toBe('שניצל');
    expect(found('עוגת שוקולד')[0]).toBe('עוגת שוקולד בחושה');
  });

  it('what is written only in the steps or notes is told apart', () => {
    expect(findRecipes(book, 'פירה')).toMatchObject({ how: 'inside', recipes: [{ id: 'schnitzel' }] });
    expect(findRecipes(book, 'מיקסר')).toMatchObject({ how: 'inside', recipes: [{ id: 'seed-challah' }] });
  });
});

describe('words that mean something', () => {
  const sweets = ['עוגת שוקולד בחושה', "עוגיות שוקולד צ'יפס"];
  it('"something sweet" is a dessert, not sweet paprika', () => {
    for (const query of ['מתוק', 'משהו מתוק']) {
      expect(found(query).slice(0, 2)).toEqual(sweets);
      expect(found(query)).not.toContain('שניצל פריך');
      expect(found(query)).not.toContain('שקשוקה של שישי בבוקר');
    }
    expect(found('פפריקה מתוקה')).toEqual(expect.arrayContaining(['שקשוקה של שישי בבוקר', 'שניצל פריך', 'קציצות ברוטב עגבניות']));
  });
  it.each([
    ['מהיר', ['סלט ישראלי קצוץ דק', 'אורז לבן']],
    ['משהו קל', ['סלט ישראלי קצוץ דק', "עוגיות שוקולד צ'יפס", 'אורז לבן']],
    ['משהו חם', ['מרק עוף צלול']],
    ['בשרי', ['מרק עוף צלול', 'שניצל פריך', 'קציצות ברוטב עגבניות']],
    ['חלבי', ['עוגת שוקולד בחושה', 'סופגניות ביתיות לחנוכה', "עוגיות שוקולד צ'יפס"]],
    ['לנכדים', ['קציצות ברוטב עגבניות']],
    ['לחג', ['מרק עוף צלול', 'חלה מתוקה לשבת', 'סופגניות ביתיות לחנוכה']],
    ['משהו לשבת', ['חלה מתוקה לשבת', 'שקשוקה של שישי בבוקר', 'מרק עוף צלול']],
    ['לחנוכה', ['סופגניות ביתיות לחנוכה']],
    ['עוגה ליום הולדת', ['עוגת שוקולד בחושה']],
  ])('%s', (query, expected) => expect(new Set(found(query))).toEqual(new Set(expected)));
});

describe('איך באמת מבקשים אוכל', () => {
  it.each([
    ['ארוחת בוקר', ['שקשוקה של שישי בבוקר']],
    ['משהו מהיר לערב', ['סלט ישראלי קצוץ דק']],
    ['מנה עיקרית', ['שקשוקה של שישי בבוקר', 'שניצל פריך', 'קציצות ברוטב עגבניות']],
    ['כדורי בשר', ['קציצות ברוטב עגבניות']],
    ['עגת שוקולד', ['עוגת שוקולד בחושה']],
  ])('%s', (query, expected) => expect(new Set(found(query))).toEqual(new Set(expected)));

  it('"מחזה עוף" הוא חזה עוף, ו"צ׳ולנט" הוא חמין', () => {
    const cutlet = more('cutlet', 'רצועות מוקפצות', { ingredients: ['500 גרם רצועות מחזה עוף'] });
    const hamin = more('hamin', 'חמין של סבתא', {});
    expect(titles(findRecipes([...book, cutlet], 'חזה עוף').recipes).sort()).toEqual(['רצועות מוקפצות', 'שניצל פריך']);
    expect(titles(findRecipes([...book, hamin], "צ'ולנט").recipes)).toEqual(['חמין של סבתא']);
  });

  it('מה שהיא כתבה בעצמה קודם לשם אחר של אותו מאכל', () => {
    const own = more('own', 'כדורי בשר של דודה רינה', {});
    expect(titles(findRecipes([...book, own], 'כדורי בשר').recipes)).toEqual(['כדורי בשר של דודה רינה']);
  });

  it('"שישי" הוא לא "שיש"', () => {
    const marble = more('marble', 'עוגת שיש', { categories: ['desserts'] });
    expect(titles(findRecipes([...book, marble], 'ארוחת שישי').recipes)).not.toContain('עוגת שיש');
  });
});

describe('בלי משהו', () => {
  const all = (query: string, extra: Recipe[] = []) => findRecipes([...book, ...extra], query).recipes;
  it('אף מתכון עם ביצים לא מופיע ב"בלי ביצים"', () => {
    const list = all('בלי ביצים');
    expect(list.length).toBeGreaterThan(2);
    for (const r of list) expect(r.ingredients.join(' '), r.title).not.toMatch(/ביצ|חלמונ|חלבון|מיונז/);
  });
  it('"בלי חלב" הוא גם בלי גבינה, ו"עוגה בלי חלב" היא קודם כול עוגה', () => {
    const cheese = more('cheese', 'עוגת גבינה', { categories: ['desserts'], ingredients: ['500 גרם גבינה לבנה'] });
    const orange = more('orange', 'עוגת תפוזים', { categories: ['desserts'], ingredients: ['2 תפוזים'] });
    expect(titles(all('עוגה בלי חלב', [cheese, orange]))).toEqual(['עוגת תפוזים']);
  });
  it('מתכון שכתוב עליו "בלי אפייה" קודם, ומתכון בלי מצרכים לא מבטיח כלום', () => {
    const cold = more('cold', 'עוגת ביסקוויטים בלי אפייה', { ingredients: ['ביסקוויטים'] });
    expect(titles(all('בלי אפייה', [cold]))).toEqual(['עוגת ביסקוויטים בלי אפייה']);
    expect(all('בלי אפייה')).toEqual([]);
    expect(all('בלי גלוטן')).toEqual([]);
    const bare = more('bare', 'רק שם', { ingredients: [] });
    expect(titles(all('בלי ביצים', [bare]))).not.toContain('רק שם');
  });
  it('"ללא" הוא "בלי"', () => expect(titles(all('ללא ביצים'))).toEqual(titles(all('בלי ביצים'))));
  it('מילה שלא מוכרת לא מחזירה את כל הספר', () => expect(all('בלי קשקושים')).toEqual([]));
});

describe('typing letter by letter', () => {
  it.each(['שקשוקה', 'קציצות', 'עוגיות', 'מרק עוף', 'תפוחי אדמה בתנור', 'משהו מתוק'])('%s never goes empty on the way', (word) => {
    for (let i = 1; i <= word.length; i++) expect(found(word.slice(0, i)).length, word.slice(0, i)).toBeGreaterThan(0);
  });
  it('the dish that was found stays while the word gets longer', () => {
    for (let i = 3; i <= 'שוקולד'.length; i++) expect(found('שוקולד'.slice(0, i))[0]).toBe('עוגת שוקולד בחושה');
    for (let i = 4; i <= 'שקולד'.length; i++) expect(found('שקולד'.slice(0, i))[0]).toBe('עוגת שוקולד בחושה');
  });
  it('is quick in a big book', () => {
    const big = Array.from({ length: 300 }, (_, i) => ({ ...book[i % book.length], id: `b${i}`, title: `${book[i % book.length].title} ${i}` }));
    findRecipes(big, 'חימום');
    const times = ['ש', 'שק', 'שקו', 'שקול', 'שקולד', 'משהו מתוק', 'עוגת גבינה'].map((q) => {
      const start = performance.now();
      findRecipes(big, q);
      return performance.now() - start;
    });
    // במחשב הזה כל אות לוקחת פחות מ-20 אלפיות. הגבול רחב כדי לא להיכשל במחשב עמוס
    expect(Math.max(...times)).toBeLessThan(120);
  });
});

describe('textMatches', () => {
  it('finds an ingredient by any form of its name', () => {
    expect(textMatches('עגבניות', 'עגבניה')).toBe(true);
    expect(textMatches('ביצים', 'ביצ')).toBe(true);
    expect(textMatches('תפוחי אדמה', 'תפוחי אד')).toBe(true);
    expect(textMatches('חלב', 'חלה')).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookRecipe } from '../../data/recipes';
import { FIXTURES } from '../../test/fixtures';
import { ingredientKey } from '../pantry';
import { ideasFor, ideasFromHome, ideasOutsideBook, searchCollection } from './demo';

const collection: BookRecipe[] = FIXTURES.map((r) => ({ ...r, starter: true }));
const titles = (q: string) => searchCollection(q, collection).map((f) => f.title);

describe('searchCollection (ideas from the app)', () => {
  it('finds by name and by ingredient', () => {
    expect(titles('שוקולד')[0]).toBe('עוגת שוקולד בחושה');
    expect(titles('עגבניות').length).toBeGreaterThan(0);
  });
  it('falls back to any of the words, and to a singular or plural form', () => {
    expect(titles('עוגת גבינה עם פירות יער')).toContain('עוגת שוקולד בחושה');
    expect(titles('עוגות')).toContain('עוגת שוקולד בחושה');
    expect(titles('מרקים')).toContain('מרק עוף צלול');
  });
  it('says honestly that there is nothing', () => expect(titles('סושי')).toEqual([]));
  it('without words, shows all the ideas', () => expect(titles('')).toHaveLength(collection.length));
  it('gives a full draft, marked as coming from the app, without internal details', () => {
    const [found] = searchCollection('שוקולד', collection);
    expect(found.site).toBe('מהרעיונות של האפליקציה');
    expect(found.url).toBeUndefined();
    expect(found.recipe!.ingredients!.length).toBeGreaterThan(3);
    for (const key of ['id', 'starter', 'favorite', 'createdAt', 'updatedAt']) expect(found.recipe).not.toHaveProperty(key);
  });
});

describe('ideasOutsideBook', () => {
  const ideas = (query: string, book: { id: string; title: string }[] = [], options = {}) => ideasOutsideBook(query, book, options).map((r) => r.title);
  it('offers the recipes of the app that she does not have', () => {
    expect(ideas('לביבות')).toEqual(['לביבות תפוחי אדמה']);
    expect(ideas('לביבות', [{ id: 'mine', title: 'לביבות תפוחי אדמה' }])).toEqual([]);
    const [latkes] = ideasOutsideBook('לביבות', []);
    expect(ideas('לביבות', [{ id: latkes.id, title: 'הלביבות שלי' }])).toEqual([]);
  });
  it('a few at most, and nothing for one letter or for filler words', () => {
    expect(ideas('מתוק')).toHaveLength(4);
    expect(ideas('מתוק', [], { limit: 2 })).toHaveLength(2);
    expect(ideas('ש')).toEqual([]);
    expect(ideas('משהו טעים')).toEqual([]);
  });
  it('forgives a typo only when asked to', () => {
    expect(ideas('לבבות')).toEqual([]);
    expect(ideas('לבבות', [], { typo: true })).toEqual(['לביבות תפוחי אדמה']);
  });
});

describe('ideasFor', () => {
  const winter = new Date(2026, 11, 22, 10);
  it('a few ideas of one kind that are not in the book', () => {
    const soups = ideasFor('soups', [], winter);
    expect(soups).toHaveLength(3);
    for (const r of soups) expect(r.categories).toContain('soups');
    const others = ideasFor('soups', soups, winter);
    for (const r of others) expect(soups.map((s) => s.id)).not.toContain(r.id);
  });
  it('the same ideas all day, and others on another day', () => {
    const names = (d: Date) => ideasFor('desserts', [], d).map((r) => r.title);
    expect(names(new Date(2026, 11, 22, 21))).toEqual(names(winter));
    expect(new Set([...names(winter), ...names(new Date(2026, 11, 23)), ...names(new Date(2026, 11, 24))]).size).toBeGreaterThan(3);
  });
  it('Pesach recipes are offered near Pesach, not in December', () => {
    const forPesach = (d: Date) => (['baking', 'desserts', 'holidays'] as const).flatMap((c) => ideasFor(c, [], d, 50)).filter((r) => r.occasions?.includes('pesach'));
    expect(forPesach(winter).filter((r) => r.occasions!.every((o) => o === 'pesach'))).toEqual([]);
    expect(forPesach(new Date(2027, 3, 12, 10)).length).toBeGreaterThan(0);
  });
  it('no bread on Pesach, and nothing at all on Yom Kippur', () => {
    const pesach = ideasFor('baking', [], new Date(2027, 3, 23, 10), 50);
    expect(pesach.every((r) => r.occasions?.includes('pesach') || !/קמח(?! מצה)|שמרים/.test(r.ingredients.join(' ')))).toBe(true);
    expect(ideasFor('soups', [], new Date(2026, 8, 21, 10))).toEqual([]);
  });
});

describe('ideas follow the calendar', () => {
  const names = (category: Parameters<typeof ideasFor>[0], d: Date) => ideasFor(category, [], d, 50).map((r) => r.title);
  it('no doughnuts or hamantaschen among the desserts of June', () => {
    const june = names('desserts', new Date(2027, 5, 21, 10)).join();
    expect(june).not.toMatch(/סופגניות|אוזני המן|לחנוכה|לפסח/);
    expect(names('desserts', new Date(2026, 11, 2, 10)).join()).toMatch(/סופגניות/);
  });
  it('the holidays page shows the coming holiday, also when it is far', () => {
    expect(names('holidays', new Date(2027, 6, 20, 10))).toContain('עוגת דבש');
    expect(names('holidays', new Date(2027, 6, 20, 10)).join()).not.toMatch(/סופגניות|מצה|אוזני המן/);
    expect(names('holidays', new Date(2027, 2, 15, 10))).toContain('אוזני המן במילוי תמרים');
  });
  it('mufleta when Passover ends, not before', () => {
    expect(names('baking', new Date(2027, 3, 28, 15)).join()).not.toContain('מופלט');
    expect(names('baking', new Date(2027, 3, 28, 22))[0]).toContain('מופלט');
    expect(names('baking', new Date(2027, 5, 21, 10)).join()).not.toContain('מופלט');
  });
});

describe('ideasFromHome', () => {
  const have = (...items: string[]) => items.map(ingredientKey);
  const summer = new Date(2027, 5, 21, 10);
  const titlesOf = (items: string[], now = summer, book: { id: string; title: string }[] = []) => ideasFromHome(have(...items), book, now).map((m) => m.recipe.title);

  it('zucchini and milk: what is made of zucchini, and what is missing', () => {
    const [first] = ideasFromHome(have('קישואים', 'חלב'), [], summer);
    expect(first.recipe.title).toBe('פשטידת קישואים');
    expect(first.missing).toContain('ביצים');
    for (const m of ideasFromHome(have('קישואים', 'חלב'), [], summer)) expect(m.recipe.ingredients.join(), m.recipe.title).toContain('קישוא');
  });
  it('three at most, never what she has or took out, and nothing when nothing is close', () => {
    expect(titlesOf(['ביצים', 'חלב', 'בצל']).length).toBeLessThanOrEqual(3);
    expect(titlesOf(['קישואים', 'חלב'], summer, [{ id: 'x', title: 'פשטידת קישואים' }])).not.toContain('פשטידת קישואים');
    expect(titlesOf([])).toEqual([]);
    expect(titlesOf(['אבוקדו'])).toEqual([]);
  });
  it('when her book has nothing for it, an idea that misses a lot is still better than "not found"', () => {
    expect(titlesOf(['דג'])).toEqual([]);
    const far = ideasFromHome(have('דג'), [], summer, { far: true });
    expect(far.length).toBeGreaterThan(0);
    for (const m of far) expect(m.recipe.ingredients.join(), m.recipe.title).toContain('דג');
    expect(ideasFromHome(have('אבוקדו'), [], summer, { far: true })).toEqual([]);
  });
  it('no chametz on Passover, no holiday dishes far from the holiday, nothing on Yom Kippur', () => {
    const milk = ['ביצים', 'חלב', 'חמאה', 'שמרים'];
    for (const m of ideasFromHome(have(...milk), [], new Date(2027, 3, 24, 10))) expect(m.recipe.ingredients.join(), m.recipe.title).not.toMatch(/קמח(?! מצה)|שמרים/);
    expect(titlesOf(milk).join()).not.toMatch(/סופגניות|אוזני המן|מופלט/);
    expect(titlesOf(milk, new Date(2026, 8, 21, 10))).toEqual([]);
  });
});

describe('pickSearch', () => {
  beforeEach(() => {
    vi.resetModules(); // התשובה של השרת נשמרת בזיכרון של המודול
    vi.stubGlobal('navigator', { onLine: true });
  });
  afterEach(() => vi.unstubAllGlobals());
  const server = (handler: (url: string) => Response | Promise<Response>) => {
    const fetch = vi.fn(async (url: string) => handler(url));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it('uses the web when the server says it is on, and asks only once', async () => {
    const { pickSearch } = await import('./index');
    const results = [{ id: '1', title: 'מרק', site: 'אתר', summary: '', url: 'https://a-example.com/1' }];
    const fetch = server((u) => reply(u.includes('q=') ? { results } : { enabled: true }));
    expect((await pickSearch()).kind).toBe('web');
    const search = await pickSearch();
    expect(await search.search('מרק & עוד')).toEqual(results);
    expect(fetch.mock.calls.map(([u]) => u)).toEqual(['/api/search', `/api/search?q=${encodeURIComponent('מרק & עוד')}`]);
  });

  it('uses the ideas of the app when search is off, offline or not answering', async () => {
    const { pickSearch } = await import('./index');
    server(() => Promise.reject(new TypeError('offline')));
    expect((await pickSearch()).kind).toBe('demo');
    // תקלה זמנית לא נזכרת
    server(() => reply({ enabled: true }));
    expect((await pickSearch()).kind).toBe('web');
    vi.stubGlobal('navigator', { onLine: false });
    expect((await pickSearch()).kind).toBe('demo');
  });

  it('stays with the ideas of the app when the server has no key', async () => {
    const { pickSearch } = await import('./index');
    server(() => reply({ enabled: false }));
    expect((await pickSearch()).kind).toBe('demo');
  });

  it('a failed web search is an error, not an empty list', async () => {
    const { webSearch } = await import('./web');
    server(() => reply({ error: 'busy' }, 429));
    await expect(webSearch.search('מרק')).rejects.toThrow('busy');
  });

  it('sends her to Google with the right words', async () => {
    const { googleUrl } = await import('./index');
    expect(new URL(googleUrl('עוגת גזר')).searchParams.get('q')).toBe('מתכון עוגת גזר');
  });
});

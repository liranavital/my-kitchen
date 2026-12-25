import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet } from '../functions/api/search';
import type { FetchFn } from './safeFetch';
import { searchRecipes } from './searchRecipes';

const KEY = 'test-key-123';
const env = { RECIPE_SEARCH_KEY: KEY };
const result = (over: object = {}) => ({ title: 'עוגת תפוחים רכה | טעים לדוגמה', url: 'https://www.taim-example.com/apple', description: 'עוגה <strong>ביתית</strong> &amp; פשוטה', profile: { name: 'טעים לדוגמה' }, ...over });
const provider = (body: unknown, status = 200) => vi.fn<FetchFn>(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
const web = (...results: unknown[]) => provider({ web: { results } });
const titles = async (fetch: FetchFn) => {
  const { body } = await searchRecipes('עוגה', env, fetch);
  return 'results' in body ? body.results.map((r) => r.title) : body.error;
};

describe('searchRecipes', () => {
  it('is off without a key, and asks nobody', async () => {
    const fetch = web(result());
    expect(await searchRecipes('עוגה', {}, fetch)).toEqual({ status: 503, body: { error: 'disabled' } });
    expect(await searchRecipes('עוגה', { RECIPE_SEARCH_KEY: '' }, fetch)).toEqual({ status: 503, body: { error: 'disabled' } });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks for recipes in Hebrew, with the key only in the header', async () => {
    const fetch = web(result());
    const answer = await searchRecipes('  עוגת   תפוחים ', env, fetch);
    const [url, init] = fetch.mock.calls[0];
    const asked = new URL(url);
    expect(asked.origin + asked.pathname).toBe('https://api.search.brave.com/res/v1/web/search');
    expect(asked.searchParams.get('q')).toBe('מתכון עוגת תפוחים');
    expect(asked.searchParams.get('search_lang')).toBe('he');
    expect((init.headers as Record<string, string>)['x-subscription-token']).toBe(KEY);
    expect(url).not.toContain(KEY);
    expect(JSON.stringify(answer)).not.toContain(KEY);
    expect(answer).toEqual({
      status: 200,
      body: { results: [{ id: 'https://www.taim-example.com/apple', title: 'עוגת תפוחים רכה', site: 'טעים לדוגמה', summary: 'עוגה ביתית & פשוטה', url: 'https://www.taim-example.com/apple' }] },
    });
  });

  it('does not add the word recipe twice, and limits the length of the question', async () => {
    const fetch = web();
    await searchRecipes('מתכונים לחנוכה', env, fetch);
    await searchRecipes('א'.repeat(500), env, fetch);
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('q')).toBe('מתכונים לחנוכה');
    expect(new URL(fetch.mock.calls[1][0]).searchParams.get('q')!.length).toBeLessThan(120);
    expect(await searchRecipes('  ', env, fetch)).toMatchObject({ status: 400 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('keeps only pages that can hold a recipe she can read', async () => {
    const fetch = web(
      result({ url: 'https://www.youtube.com/watch?v=1' }),
      result({ url: 'https://he-il.facebook.com/post/1' }),
      result({ url: 'https://www.taim-example.com/' }),
      result({ url: 'http://192.168.1.1/recipe' }),
      result({ url: 'javascript:alert(1)' }),
      result({ title: 'Apple cake' }),
      result({ url: undefined }),
      result({ title: 'עוגה א' }),
      result({ title: 'עוגה א שוב' }),
      result({ title: 'עוגה ב', url: 'https://b-example.co.il/x', profile: undefined, description: undefined }),
    );
    expect(await titles(fetch)).toEqual(['עוגה א', 'עוגה ב']);
  });

  it('סרטונים ורשתות חברתיות לא מוצעים, ואתר שרק נגמר באותה אות כן', async () => {
    const hosts = ['youtube.com', 'youtu.be', 'm.facebook.com', 'instagram.com', 'www.tiktok.com', 'pinterest.co.uk', 'x.com', 'www.reddit.com', 'he.wikipedia.org', 'linkedin.com', 'www.max-example.co.il', 'www.felix.com'];
    const fetch = web(...hosts.map((host) => result({ title: `עוגה ${host}`, url: `https://${host}/recipe` })));
    expect(await titles(fetch)).toEqual(['עוגה www.max-example.co.il', 'עוגה www.felix.com']);
  });

  it('תוצאה בלי שם אתר ובלי תיאור: כתובת האתר, ובלי מילים שלא נכתבו', async () => {
    const { body } = await searchRecipes('עוגה', env, web(result({ title: 'עוגה', url: 'https://www.b-example.co.il/x', profile: undefined, description: undefined })));
    expect(body).toMatchObject({ results: [{ title: 'עוגה', site: 'b-example.co.il', summary: '' }] });
  });

  it('shortens long descriptions and long lists', async () => {
    const { body } = await searchRecipes('עוגה', env, web(...Array.from({ length: 20 }, (_, i) => result({ url: `https://a-example.com/${i}`, description: 'מילה '.repeat(100) }))));
    const results = 'results' in body ? body.results : [];
    expect(results).toHaveLength(10);
    expect(results[0].summary.length).toBeLessThanOrEqual(111);
    expect(results[0].summary.endsWith('…')).toBe(true);
    expect(results[0].summary).toMatch(/^(מילה )+מילה…$/); // לא נחתך באמצע מילה
  });

  it.each<[string, FetchFn, number, string]>([
    ['a wrong key', provider({ error: {} }, 401), 503, 'bad_key'],
    ['a wrong key, the way Brave says it', provider({ error: { code: 'SUBSCRIPTION_TOKEN_INVALID', status: 422 } }, 422), 503, 'bad_key'],
    ['a key that was blocked', provider({ error: {} }, 403), 503, 'bad_key'],
    ['the paid quota is over', provider({ error: {} }, 402), 429, 'busy'],
    ['too many requests', provider({ error: { code: 'RATE_LIMITED' } }, 429), 429, 'busy'],
    ['a bad question', provider({ error: { code: 'VALIDATION' } }, 422), 502, 'failed'],
    ['a provider that is down', provider('oops', 500), 502, 'failed'],
    ['an answer that is not JSON', provider('<html>'), 502, 'failed'],
    ['no connection', async () => Promise.reject(new TypeError('connect')), 502, 'failed'],
  ])('%s', async (_name, fetch, status, error) => expect(await searchRecipes('עוגה', env, fetch)).toEqual({ status, body: { error } }));

  it('no results is an empty list, not an error', async () => {
    expect(await searchRecipes('עוגה', env, provider({ type: 'search' }))).toEqual({ status: 200, body: { results: [] } });
  });
});

describe('GET /api/search', () => {
  afterEach(() => vi.unstubAllGlobals());
  const call = (query: string, vars: object, headers: Record<string, string> = {}) =>
    (onRequestGet as unknown as (c: object) => Promise<Response>)({ request: new Request(`https://app.example.com/api/search${query}`, { headers }), env: vars });

  it('says whether search is on, without telling the key', async () => {
    expect(await (await call('', {})).json()).toEqual({ enabled: false });
    const on = await (await call('', env)).text();
    expect(JSON.parse(on)).toEqual({ enabled: true });
    expect(on).not.toContain(KEY);
  });

  it('refuses other sites, and remembers only good answers', async () => {
    vi.stubGlobal('fetch', web(result()));
    expect((await call('?q=x', env, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await call('?q=x', env)).headers.get('cache-control')).toContain('max-age');
    expect((await call('?q=x', {})).headers.get('cache-control')).toBe('no-store');
  });
});

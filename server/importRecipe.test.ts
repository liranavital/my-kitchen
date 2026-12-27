import { describe, expect, it, vi } from 'vitest';
import { onRequestGet } from '../functions/api/import';
import { importRecipe } from './importRecipe';
import { PAGES } from './pages.fixtures';
import type { FetchFn } from './safeFetch';

const recipe = { '@type': 'Recipe', name: 'מרק כתום', recipeIngredient: ['2 גזרים'], recipeInstructions: ['מבשלים'], image: ['/big.jpg', 'https://cdn.taim-example.com/small.webp'], totalTime: 'PT30M' };
const html = (data: unknown = recipe, head = '') => `<html><head><meta property="og:site_name" content="טעים לדוגמה">${head}</head><script type="application/ld+json">${JSON.stringify(data)}</script></html>`;
const reply = (body: BodyInit | null, type: string, status = 200) => new Response(body, { status, headers: { 'content-type': type } });
/** אתר מדומה: כתובת → תשובה. כל כתובת אחרת מחזירה 404 */
const site = (pages: Record<string, () => Response>) => vi.fn<FetchFn>(async (u) => pages[u]?.() ?? reply(null, 'text/html', 404));
const LINK = 'https://www.taim-example.com/soup';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

describe('importRecipe', () => {
  it('returns the recipe with its picture and source', async () => {
    const fetch = site({ [LINK]: () => reply(html(), 'text/html'), 'https://www.taim-example.com/big.jpg': () => reply(JPEG, 'image/jpeg') });
    expect(await importRecipe(LINK, { fetch })).toEqual({
      status: 200,
      body: {
        recipe: {
          title: 'מרק כתום', ingredients: ['2 גזרים'], steps: ['מבשלים'], servings: null, prepMinutes: 30, cookMinutes: null,
          image: 'data:image/jpeg;base64,/9j/4A==',
          source: { url: LINK, site: 'טעים לדוגמה' },
        },
      },
    });
  });

  it('encodes a big picture correctly', async () => {
    const big = Uint8Array.from({ length: 200_001 }, (_, i) => i % 251);
    const fetch = site({ [LINK]: () => reply(html(), 'text/html'), 'https://www.taim-example.com/big.jpg': () => reply(big, 'image/jpeg; x=1') });
    const { body } = await importRecipe(LINK, { fetch });
    const image = 'recipe' in body ? body.recipe.image! : '';
    expect(image.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(Buffer.from(image.split(',')[1], 'base64').equals(Buffer.from(big))).toBe(true);
  });

  it('tries the next picture, and a recipe without a picture is still a recipe', async () => {
    const small = () => reply(JPEG, 'image/webp');
    const pages = { [LINK]: () => reply(html(), 'text/html'), 'https://www.taim-example.com/big.jpg': () => reply('<svg/>', 'image/svg+xml'), 'https://cdn.taim-example.com/small.webp': small };
    expect(await importRecipe(LINK, { fetch: site(pages) })).toMatchObject({ body: { recipe: { image: expect.stringMatching(/^data:image\/webp/) } } });
    for (const bad of [() => reply(new Uint8Array(5 * 1024 * 1024), 'image/jpeg'), () => reply('x', 'text/html'), () => reply(null, 'image/png', 500), () => reply(null, 'image/png')])
      expect(await importRecipe(LINK, { fetch: site({ ...pages, 'https://www.taim-example.com/big.jpg': bad, 'https://cdn.taim-example.com/small.webp': bad }) })).toMatchObject({ status: 200, body: { recipe: { title: 'מרק כתום', image: null } } });
  });

  it('כל סוג תמונה שהטלפון מציג מתקבל, ואחרי שלוש שלא נפתחו מפסיקים לנסות', async () => {
    const big = 'https://www.taim-example.com/big.jpg';
    for (const type of ['image/jpg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])
      expect(await importRecipe(LINK, { fetch: site({ [LINK]: () => reply(html(), 'text/html'), [big]: () => reply(JPEG, type) }) }), type).toMatchObject({ body: { recipe: { image: `data:${type};base64,/9j/4A==` } } });
    const many = Array.from({ length: 9 }, (_, i) => `/${i}.jpg`);
    const fetch = site({ [LINK]: () => reply(html({ ...recipe, image: many }), 'text/html') });
    expect(await importRecipe(LINK, { fetch })).toMatchObject({ status: 200, body: { recipe: { image: null } } });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('דף כבד ותמונה כבדה, כמו שיש באתרים, עדיין נקראים', async () => {
    const heavy = 3.5 * 1024 * 1024;
    const fetch = site({ [LINK]: () => reply(html(recipe, `<script>${'x'.repeat(heavy)}</script>`), 'application/xhtml+xml'), 'https://www.taim-example.com/big.jpg': () => reply(new Uint8Array(heavy), 'image/jpeg') });
    expect(await importRecipe(LINK, { fetch })).toMatchObject({ status: 200, body: { recipe: { title: 'מרק כתום', image: expect.stringMatching(/^data:image\/jpeg/) } } });
  });

  it('applies the same address rules to the picture', async () => {
    const fetch = site({ [LINK]: () => reply(html({ ...recipe, image: ['http://169.254.169.254/x.png', 'http://localhost/x.png', 'file:///x.png'] }), 'text/html') });
    expect(await importRecipe(LINK, { fetch })).toMatchObject({ status: 200, body: { recipe: { image: null } } });
    expect(fetch.mock.calls.map(([u]) => u)).toEqual([LINK]);
  });

  it('a slow picture does not hold back the recipe', async () => {
    const fetch: FetchFn = (u, init) => (u === LINK ? Promise.resolve(reply(html(), 'text/html')) : new Promise((_r, no) => init.signal!.addEventListener('abort', () => no(init.signal!.reason))));
    expect(await importRecipe(LINK, { fetch, imageTimeoutMs: 20 })).toMatchObject({ status: 200, body: { recipe: { image: null } } });
  });

  it('reads an old page in windows-1255', async () => {
    const bytes = Uint8Array.from(html(), (c) => (c >= 'א' && c <= 'ת' ? c.charCodeAt(0) - 0x5d0 + 0xe0 : c.charCodeAt(0)));
    expect(await importRecipe(LINK, { fetch: site({ [LINK]: () => reply(bytes, 'text/html; charset=windows-1255') }) })).toMatchObject({ body: { recipe: { title: 'מרק כתום', ingredients: ['2 גזרים'] } } });
  });

  it('פורטל ישן ב-windows-1255 בלי schema.org, מהבתים ועד המתכון', async () => {
    const old = PAGES.find((p) => p.html.includes('charset=windows-1255'))!;
    const bytes = Uint8Array.from(old.html, (c) => (c >= 'א' && c <= 'ת' ? c.charCodeAt(0) - 0x5d0 + 0xe0 : c.charCodeAt(0)));
    expect(await importRecipe(LINK, { fetch: site({ [LINK]: () => reply(bytes, 'text/html') }) })).toMatchObject({ status: 200, body: { recipe: old.want! } });
  });

  it('keeps the final address as the source, without tracking codes', async () => {
    const fetch = site({
      'https://short-example.com/x': () => new Response(null, { status: 301, headers: { location: `${LINK}?id=5&utm_source=whatsapp&fbclid=abc#top` } }),
      [`${LINK}?id=5&utm_source=whatsapp&fbclid=abc#top`]: () => reply(html(), 'text/html'),
    });
    expect(await importRecipe('https://short-example.com/x', { fetch })).toMatchObject({ body: { recipe: { source: { url: `${LINK}?id=5` } } } });
  });

  it('סימני מעקב מכל המקורות יורדים מהקישור, ומה ששייך לכתובת נשאר', async () => {
    const tracked = `${LINK}?p=5&gclid=1&igshid=2&mc_cid=3&MC_EID=4&utm_medium=x&my_gclid=6&gclid_x=7`;
    expect(await importRecipe(tracked, { fetch: site({ [tracked]: () => reply(html(), 'text/html') }) })).toMatchObject({ body: { recipe: { source: { url: `${LINK}?p=5&my_gclid=6&gclid_x=7` } } } });
  });

  it('without a recipe in the page, returns what it did find', async () => {
    const page = '<head><meta property="og:title" content="עוגה של שבת"><meta property="og:image" content="/c.jpg"></head><p>סיפור ארוך וסודי</p>';
    const fetch = site({ [LINK]: () => reply(page, 'text/html'), 'https://www.taim-example.com/c.jpg': () => reply(JPEG, 'image/jpeg') });
    const result = await importRecipe(LINK, { fetch });
    expect(result).toEqual({ status: 422, body: { error: 'no_recipe', page: { title: 'עוגה של שבת', image: 'data:image/jpeg;base64,/9j/4A==', source: { url: LINK, site: 'taim-example.com' } } } });
    expect(JSON.stringify(result)).not.toContain('סודי');
  });

  it.each<[string, () => Response | Promise<Response>, number, string]>([
    ['a missing page', () => reply('<h1>Not found</h1>', 'text/html', 404), 404, 'not_found'],
    ['a site that refuses', () => reply('<h1>Forbidden</h1>', 'text/html', 403), 422, 'blocked'],
    ['a page with nothing but a robot check', () => reply('<html><head><META NAME="robots" CONTENT="noindex"><script src="/_check?a=1"></script></head><body></body></html>', 'text/html'), 422, 'blocked'],
    ['a PDF', () => reply('%PDF', 'application/pdf'), 422, 'no_recipe'],
    ['a huge page', () => reply('x'.repeat(4 * 1024 * 1024 + 1), 'text/html'), 422, 'no_recipe'],
    ['a site that is down', () => Promise.reject(new TypeError('connect')), 502, 'failed'],
  ])('%s', async (_name, answer, status, error) => expect(await importRecipe(LINK, { fetch: async () => answer() })).toEqual({ status, body: { error } }));

  it('reports a slow site', async () => {
    const hang: FetchFn = (_u, init) => new Promise((_r, no) => init.signal!.addEventListener('abort', () => no(init.signal!.reason)));
    expect(await importRecipe(LINK, { fetch: hang, pageTimeoutMs: 20 })).toEqual({ status: 504, body: { error: 'timeout' } });
  });

  it('refuses bad addresses before any request', async () => {
    const fetch = site({});
    for (const bad of [null, '', 'עוגה', 'http://127.0.0.1/', 'file:///etc/passwd', `https://example.com/${'a'.repeat(2000)}`]) expect(await importRecipe(bad, { fetch })).toEqual({ status: 400, body: { error: 'bad_url' } });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('GET /api/import', () => {
  const call = (query: string, headers: Record<string, string> = {}) => (onRequestGet as unknown as (c: { request: Request }) => Promise<Response>)({ request: new Request(`https://app.example.com/api/import${query}`, { headers }) });

  it('refuses other sites, and never opens the door with CORS headers', async () => {
    for (const headers of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://evil.example.org' }]) {
      const res = await call('?url=http://127.0.0.1/', headers);
      expect(res.status).toBe(403);
      expect(res.headers.get('access-control-allow-origin')).toBeNull();
    }
  });

  it('answers the app itself in JSON', async () => {
    const res = await call('?url=http://127.0.0.1/', { 'sec-fetch-site': 'same-origin' });
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(await res.json()).toEqual({ error: 'bad_url' });
    expect((await call('?url=https://app.example.com/api/import')).status).toBe(400);
    expect((await call('')).status).toBe(400);
  });
});

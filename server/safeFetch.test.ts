import { describe, expect, it, vi } from 'vitest';
import { FetchFailure, publicUrl, safeFetch, type FetchFn } from './safeFetch';

const opts = (fetch: FetchFn, extra = {}) => ({ fetch, accept: 'text/html', type: /^text\/html/, maxBytes: 1000, signal: AbortSignal.timeout(2000), ...extra });
const page = (body: BodyInit = '<p>שלום</p>', init: ResponseInit = {}) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });
const redirect = (location: string, status = 302) => new Response(null, { status, headers: { location } });
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof FetchFailure ? e.code : `לא צפוי: ${e}`));

describe('publicUrl', () => {
  it.each(['https://www.example.com/recipe?id=3', 'http://example.co.il/מתכון/עוגה', 'https://xn--4dbcyzi5a.xn--4dbrk0ce/', 'https://example.com./a', ' https://example.com:443/ ', 'https://www.home-example.com/a', 'https://test.example.com/'])('allows %s', (u) =>
    expect(publicUrl(u)).not.toBeNull(),
  );

  it.each([
    // לא אתר בכלל
    'שלום', '', 'file:///etc/passwd', 'ftp://example.com/', 'javascript:alert(1)', 'data:text/html,hi', 'gopher://example.com/',
    // פורט או סיסמה בכתובת
    'http://example.com:8080/', 'https://example.com:22/', 'https://user:pass@example.com/', 'https://user@example.com/', 'https://:pass@example.com/', 'https://example.com@127.0.0.1/',
    // המחשב עצמו, בכל צורה
    'http://localhost/', 'http://LOCALHOST/', 'http://localhost./', 'http://app.localhost/', 'http://127.0.0.1/', 'http://127.0.0.1./', 'http://127.1/', 'http://127.255.255.254/',
    'http://2130706433/', 'http://0x7f000001/', 'http://0x7f.0.0.1/', 'http://0177.0.0.1/', 'http://017700000001/', 'http://0/', 'http://0.0.0.0/', 'http://１２７.0.0.1/', 'http://127。0。0。1/',
    // רשתות פנימיות ושירותי ענן
    'http://10.0.0.1/', 'http://172.16.0.1/', 'http://172.31.255.255/', 'http://192.168.1.1/', 'http://169.254.169.254/latest/meta-data/', 'http://100.64.0.1/', 'http://198.18.0.1/', 'http://224.0.0.1/', 'http://255.255.255.255/',
    // IPv6, כולל IPv4 עטוף
    'http://[::1]/', 'http://[::]/', 'http://[fe80::1]/', 'http://[fc00::1]/', 'http://[fd12:3456::1]/', 'http://[::ffff:127.0.0.1]/', 'http://[::ffff:7f00:1]/', 'http://[64:ff9b::7f00:1]/', 'http://[2606:4700::1111]/',
    // שמות פנימיים
    'http://router/', 'http://printer.local/', 'http://metadata.google.internal/', 'http://nas.lan/', 'http://db.corp/', 'http://x.home.arpa/', 'http://service.intranet/', 'http://a.localdomain/', 'http://a.private/', 'http://a.test/', 'http://example..com/',
  ])('refuses %s', (u) => expect(publicUrl(u)).toBeNull());
});

describe('safeFetch', () => {
  it('sends a generic request, without anything from the original visitor', async () => {
    const fetch = vi.fn<FetchFn>(async () => page());
    const res = await safeFetch('https://example.com/a', opts(fetch));
    expect(new TextDecoder().decode(res.bytes)).toBe('<p>שלום</p>');
    const init = fetch.mock.calls[0][1];
    expect(Object.keys(init.headers!).sort()).toEqual(['accept', 'accept-language', 'user-agent']);
    expect(init.redirect).toBe('manual');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('follows redirects, also relative ones, and reports the final address', async () => {
    const fetch = vi.fn<FetchFn>(async (u) => (u.endsWith('/short') ? redirect('/long/page') : page()));
    expect((await safeFetch('https://example.com/short', opts(fetch))).url.href).toBe('https://example.com/long/page');
  });

  it.each(['http://127.0.0.1/admin', 'http://169.254.169.254/', 'http://[::1]/', 'file:///etc/passwd', 'http://localhost/', 'https://example.org:8443/', '//10.0.0.1/x'])('checks every hop: a redirect to %s is never requested', async (target) => {
    const fetch = vi.fn<FetchFn>(async (u) => (u === 'https://example.com/' ? redirect('https://example.org/next') : redirect(target)));
    expect(await codeOf(safeFetch('https://example.com/', opts(fetch)))).toBe('bad_url');
    expect(fetch.mock.calls.map(([u]) => u)).toEqual(['https://example.com/', 'https://example.org/next']);
  });

  it('stops after five redirects', async () => {
    const fetch = vi.fn<FetchFn>(async (u) => redirect(`${u}x`));
    expect(await codeOf(safeFetch('https://example.com/', opts(fetch)))).toBe('failed');
    expect(fetch).toHaveBeenCalledTimes(6);
  });

  it('never calls the app itself', async () => {
    const fetch = vi.fn<FetchFn>(async () => page());
    expect(await codeOf(safeFetch('https://my-app.example.com/api/import?url=x', opts(fetch, { selfHost: 'my-app.example.com' })))).toBe('bad_url');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('stops reading at the size limit, even when the site does not say how big the page is', async () => {
    let sent = 0;
    const endless = new ReadableStream({
      pull(c) {
        sent += 400;
        c.enqueue(new Uint8Array(400));
      },
    });
    expect(await codeOf(safeFetch('https://example.com/', opts(async () => page(endless))))).toBe('too_large');
    expect(sent).toBeLessThan(5000);
    expect(await codeOf(safeFetch('https://example.com/', opts(async () => page('x', { headers: { 'content-type': 'text/html', 'content-length': '99999999' } }))))).toBe('too_large');
  });

  it('דף שמגיע בחתיכות מתחבר בסדר, בלי לאבד אות', async () => {
    const text = `<p>${'מתכון של אמא. '.repeat(20)}</p>`;
    const bytes = new TextEncoder().encode(text);
    const pieces = new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 77) c.enqueue(bytes.slice(i, i + 77));
        c.close();
      },
    });
    expect(new TextDecoder().decode((await safeFetch('https://example.com/', opts(async () => page(pieces)))).bytes)).toBe(text);
  });

  it('accepts only the content types that were asked for', async () => {
    for (const type of ['application/json', 'application/pdf', 'image/png', '']) {
      const res = new Response(new Uint8Array([1]), type ? { headers: { 'content-type': type } } : {});
      expect(await codeOf(safeFetch('https://example.com/', opts(async () => res)))).toBe('wrong_type');
    }
  });

  it.each([[404, 'not_found'], [410, 'not_found'], [401, 'blocked'], [402, 'blocked'], [403, 'blocked'], [406, 'blocked'], [451, 'blocked'], [429, 'blocked'], [503, 'blocked'], [500, 'failed'], [418, 'failed'], [304, 'failed']])('status %i means %s', async (status, code) => {
    expect(await codeOf(safeFetch('https://example.com/', opts(async () => new Response(null, { status }))))).toBe(code);
  });

  it('gives up on a slow site, and on a page that starts and then stalls', async () => {
    const signal = () => ({ signal: AbortSignal.timeout(30) });
    const hang: FetchFn = (_u, init) => new Promise((_r, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)));
    expect(await codeOf(safeFetch('https://example.com/', opts(hang, signal())))).toBe('timeout');
    const stall: FetchFn = async (_u, init) => page(new ReadableStream({ start: (c) => init.signal!.addEventListener('abort', () => c.error(init.signal!.reason)) }));
    expect(await codeOf(safeFetch('https://example.com/', opts(stall, signal())))).toBe('timeout');
    expect(await codeOf(safeFetch('https://example.com/', opts(async () => Promise.reject(new TypeError('dns')))))).toBe('failed');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** שרת שקיבל את הפנייה ולא עונה. רק מגבלת הזמן שלנו מסיימת אותה, כמו ברשת אמיתית */
const silent = () =>
  vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))));
const enabled = () => vi.fn(async () => new Response(JSON.stringify({ enabled: true })));

/** מודול חדש בכל בדיקה: התשובה של השרת נשמרת בו עד שסוגרים את האפליקציה */
async function search() {
  vi.resetModules();
  return { ...(await import('./index')), ...(await import('./web')) };
}

beforeEach(() => vi.stubGlobal('navigator', { onLine: true }));
afterEach(() => vi.unstubAllGlobals());

describe('שרת שלא עונה', () => {
  it('אחרי זמן קצוב עוברים לרעיונות של האפליקציה, ובפעם הבאה שואלים שוב', async () => {
    const { pickSearch } = await search();
    vi.stubGlobal('fetch', silent());
    expect((await pickSearch(10)).kind).toBe('demo');
    vi.stubGlobal('fetch', enabled());
    expect((await pickSearch(1000)).kind).toBe('web');
  });

  it('חיפוש ברשת שלא חוזר נכשל, כדי שהמסך יעבור לרעיונות של האפליקציה', async () => {
    const { searchWeb } = await search();
    vi.stubGlobal('fetch', silent());
    await expect(searchWeb('עוגה', 10)).rejects.toThrow();
  });
});

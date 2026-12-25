import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findLink, IMPORT_HELP, importFromLink, ImportFailure, type ImportedRecipe } from './webImport';

const LINK = 'https://www.taim-example.com/soup?a=1&b=2';
const recipe: ImportedRecipe = {
  title: 'מרק כתום', ingredients: ['2 גזרים'], steps: ['מבשלים'], servings: 4, prepMinutes: null, cookMinutes: 30,
  image: `data:image/png;base64,${btoa('png!')}`, source: { url: LINK, site: 'טעים לדוגמה' },
};
const answer = (body: unknown, status = 200) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
const shrink = async (b: Blob) => `small:${b.type}:${await b.text()}`;
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof ImportFailure ? e.code : (e as Error).name));

beforeEach(() => vi.stubGlobal('navigator', { onLine: true }));
afterEach(() => vi.unstubAllGlobals());

describe('importFromLink', () => {
  it('turns the answer into a draft: only what is known, a small picture, a source and a guess of the kind', async () => {
    const fetch = answer({ recipe });
    vi.stubGlobal('fetch', fetch);
    expect((await importFromLink(LINK, { shrink })).draft).toEqual({
      title: 'מרק כתום', ingredients: ['2 גזרים'], steps: ['מבשלים'], servings: 4, cookMinutes: 30,
      categories: ['soups'], source: recipe.source, image: 'small:image/png:png!',
    });
    expect(new URL(fetch.mock.calls[0][0], 'https://app.example.com').searchParams.get('url')).toBe(LINK);
  });

  it('a picture that does not open never costs her the recipe', async () => {
    for (const [image, fail] of [[recipe.image, true], ['data:image/png;base64,***', false], [null, false]] as const) {
      vi.stubGlobal('fetch', answer({ recipe: { ...recipe, image } }));
      const { draft } = await importFromLink(LINK, { shrink: fail ? () => Promise.reject(new Error('broken')) : shrink });
      expect(draft.title).toBe('מרק כתום');
      expect(draft.image).toBeUndefined();
    }
  });

  it('passes on why the site could not be read, and what was found anyway', async () => {
    vi.stubGlobal('fetch', answer({ error: 'no_recipe', page: { title: 'עוגת שבת', image: recipe.image, source: recipe.source } }, 422));
    const err = await importFromLink(LINK, { shrink }).catch((e) => e);
    expect(err).toBeInstanceOf(ImportFailure);
    expect(err).toMatchObject({ code: 'no_recipe', partial: { title: 'עוגת שבת', image: 'small:image/png:png!', source: recipe.source } });
    vi.stubGlobal('fetch', answer({ error: 'blocked' }, 422));
    expect(await codeOf(importFromLink(LINK))).toBe('blocked');
  });

  it('מתכון שנקרא מטקסט חופשי מגיע עם הטיפ, ועם סימן שכדאי לבדוק אותו', async () => {
    vi.stubGlobal('fetch', answer({ recipe }));
    expect((await importFromLink(LINK, { shrink })).unsure).toBe(false);
    vi.stubGlobal('fetch', answer({ recipe: { ...recipe, notes: 'טעים יותר למחרת', guessed: true } }));
    expect(await importFromLink(LINK, { shrink })).toMatchObject({ unsure: true, draft: { notes: 'טעים יותר למחרת' } });
  });

  it('understands answers that are not from our code', async () => {
    for (const [body, status, code] of [['<html>', 504, 'timeout'], ['<html>', 500, 'failed'], ['', 200, 'failed'], [{ error: 'what?' }, 500, 'failed']] as const) {
      vi.stubGlobal('fetch', answer(body, status));
      expect(await codeOf(importFromLink(LINK))).toBe(code);
    }
  });

  it('knows when there is no internet, without waiting for it', async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetch);
    expect(await codeOf(importFromLink(LINK))).toBe('offline');
    vi.stubGlobal('navigator', { onLine: false });
    expect(await codeOf(importFromLink(LINK))).toBe('offline');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('stops waiting after a while, and stops at once when she cancels', async () => {
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => new Promise((_r, no) => init.signal!.addEventListener('abort', () => no(init.signal!.reason))));
    expect(await codeOf(importFromLink(LINK, { timeoutMs: 10 }))).toBe('timeout');
    const cancel = new AbortController();
    const pending = codeOf(importFromLink(LINK, { signal: cancel.signal }));
    cancel.abort();
    expect(await pending).toBe('AbortError');
  });

  it('every failure has simple words and no technical ones', () => {
    for (const { title, text } of Object.values(IMPORT_HELP)) {
      expect(title && text).toBeTruthy();
      expect(`${title} ${text}`).not.toMatch(/שגיאה|שרת|קובץ|לוח(?![א-ת])|[a-z]/i);
    }
  });
});

describe('findLink', () => {
  it.each([
    ['https://a-example.co.il/עוגה', 'https://a-example.co.il/עוגה'],
    ['תראי איזה יופי! https://a-example.com/x?y=1.', 'https://a-example.com/x?y=1'],
    ['(ראי https://a-example.com/x)', 'https://a-example.com/x'],
    ['https://a-example.com/cake_(best)', 'https://a-example.com/cake_(best)'],
    ['\u200fhttps://a-example.com/x\u200f ותודה', 'https://a-example.com/x'],
    ['www.a-example.co.il/recipe/5', 'https://www.a-example.co.il/recipe/5'],
    ['a-example.co.il', 'https://a-example.co.il'],
    ['2 כוסות קמח.\nמערבבים', null],
    ['1.5 כוסות', null],
    ['rachel@a-example.com', null],
    ['', null],
  ])('%s', (text, link) => expect(findLink(text)).toBe(link));
});

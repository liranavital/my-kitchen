import { describe, expect, it } from 'vitest';
import { decodeRecipe, encodeRecipe, shareLink } from './shareLink';
import { FIXTURES } from '../test/fixtures';
import type { Recipe } from '../types';

const cake: Recipe = { ...FIXTURES.find((r) => r.id === 'seed-chocolate-cake')!, image: 'data:image/jpeg;base64,AAAA', favorite: true, cookedCount: 3, createdAt: 1, updatedAt: 2 };

describe('share link', () => {
  it('round-trips a recipe through a compact URL-safe string', async () => {
    const data = await encodeRecipe(cake);
    expect(data).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeRecipe(data);
    expect(back.title).toBe(cake.title);
    expect(back.ingredients).toEqual(cake.ingredients);
    expect(back.notes).toBe(cake.notes);
  });
  it('leaves out the photo and personal state, and stays short enough for WhatsApp', async () => {
    const back = (await decodeRecipe(await encodeRecipe(cake))) as Record<string, unknown>;
    expect(back.image).toBeUndefined();
    expect(back.favorite).toBeUndefined();
    expect(back.cookedCount).toBeUndefined();
    const url = await shareLink(cake, 'https://example.pages.dev');
    expect(url.startsWith('https://example.pages.dev/#/import/')).toBe(true);
    expect(url.length).toBeLessThan(2000);
  });
  it('rejects garbage', async () => {
    await expect(decodeRecipe('not-a-recipe')).rejects.toThrow();
  });
  it('מי שקיבלה את הקישור מקבלת בדיוק את אותו מתכון, על כל הפרטים שלו', async () => {
    const sent = {
      id: 'hamin-1', title: 'חמין של שבת', categories: ['mains', 'holidays'], tags: ['בשרי'], prepMinutes: 1, cookMinutes: 900, servings: 1, servingsGuessed: undefined,
      ingredients: ['לסיר:', '1 כוס שעועית'], steps: ['מבשלים כל הלילה'], notes: 'הסוד', from: 'סבתא', story: 'סיפור', emoji: '🍲', occasions: ['shabbat'], source: { url: 'https://example.com/a', site: 'האתר' },
    } satisfies Partial<Recipe>;
    expect(await decodeRecipe(await encodeRecipe({ ...cake, ...sent }))).toEqual(sent);
    // גם בלי מצרכים, או בלי הכנה, זה עדיין מתכון
    for (const part of [{ ingredients: [] }, { steps: [] }]) expect(await decodeRecipe(await encodeRecipe({ ...cake, ...sent, ...part }))).toEqual({ ...sent, ...part });
  });
});

describe('hostile or broken links', () => {
  const encodeRaw = async (obj: unknown) => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const out = new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')));
    const b = new Uint8Array(await out.arrayBuffer());
    let s = '';
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  it('קישור שנשלח מהגרסה הראשונה עדיין נפתח, עם ההערות והסוג', async () => {
    const old = { id: 'soup', title: 'מרק', category: 'soups', servings: '6', ingredients: ['מים'], steps: [], secretNotes: 'הסוד' };
    expect(await decodeRecipe(await encodeRaw(old))).toMatchObject({ id: 'soup', categories: ['soups'], servings: 6, notes: 'הסוד' });
  });

  it('normalizes wrong types instead of saving them', async () => {
    const back = await decodeRecipe(
      await encodeRaw({
        id: '../../evil',
        title: '  עוגה  ',
        category: 'not-a-category',
        servings: 'a lot',
        prepMinutes: -5,
        cookMinutes: 1e9,
        ingredients: ['2 ביצים', 42, { toString: 1 }, null],
        steps: 'not an array',
        secretNotes: { a: 1 },
        occasions: ['hanukkah', 'hanukkah', '__proto__', 7],
        emoji: '🍰🍰🍰🍰🍰🍰🍰🍰🍰🍰',
      }),
    );
    expect(back.id).toBe('');
    expect(back.title).toBe('עוגה');
    expect(back.categories).toEqual(['mains']);
    expect(back.servings).toBe(4);
    expect(back.servingsGuessed).toBe(true);
    expect(back.prepMinutes).toBe(0);
    expect(back.cookMinutes).toBe(1440);
    expect(back.ingredients).toEqual(['2 ביצים']);
    expect(back.steps).toEqual([]);
    expect(back.notes).toBe('');
    expect(back.occasions).toEqual(['hanukkah']);
    expect(back.emoji!.length).toBeLessThanOrEqual(8);
  });

  it('rejects links without a recipe, oversized links and decompression bombs', async () => {
    await expect(decodeRecipe(await encodeRaw({ title: '', ingredients: ['x'] }))).rejects.toThrow();
    await expect(decodeRecipe(await encodeRaw({ title: 'x', ingredients: [], steps: [] }))).rejects.toThrow();
    await expect(decodeRecipe(await encodeRaw([1, 2, 3]))).rejects.toThrow();
    await expect(decodeRecipe('A'.repeat(70_000))).rejects.toThrow();
    const bomb = await encodeRaw({ title: 'x', ingredients: ['x'], steps: ['a'.repeat(2_000_000)] });
    expect(bomb.length).toBeLessThan(10_000);
    await expect(decodeRecipe(bomb)).rejects.toThrow();
  });

  it('caps the size of every field', async () => {
    const back = await decodeRecipe(
      await encodeRaw({ title: 'ט'.repeat(1000), ingredients: Array(250).fill('ק'.repeat(600)), steps: ['ש'.repeat(5000)] }),
    );
    expect(back.title.length).toBe(200);
    expect(back.ingredients.length).toBe(200);
    expect(back.ingredients[0].length).toBe(500);
    expect(back.steps[0].length).toBe(2000);
  });
});

describe('importDataFromText / sameRecipe', () => {
  it('finds the import code inside a pasted WhatsApp message', async () => {
    const { importDataFromText, sameRecipe } = await import('./shareLink');
    expect(importDataFromText('שלחתי לך!\n📲 להוספה:\nhttps://x.pages.dev/#/import/abcDEF_123-xyz0123456789')).toBe('abcDEF_123-xyz0123456789');
    expect(importDataFromText('סתם טקסט')).toBeNull();
    expect(sameRecipe(cake, { ...cake })).toBe(true);
    expect(sameRecipe(cake, { ...cake, steps: [...cake.steps, 'עוד שלב'] })).toBe(false);
  });
});

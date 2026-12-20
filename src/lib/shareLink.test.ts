import { describe, expect, it } from 'vitest';
import { decodeRecipe, encodeRecipe, shareLink } from './shareLink';
import { SEED_RECIPES } from '../data/seed';
import type { Recipe } from '../types';

const cake: Recipe = { ...SEED_RECIPES.find((r) => r.id === 'seed-chocolate-cake')!, image: 'data:image/jpeg;base64,AAAA', favorite: true, cookedCount: 3, createdAt: 1, updatedAt: 2 };

describe('share link', () => {
  it('round-trips a recipe through a compact URL-safe string', async () => {
    const data = await encodeRecipe(cake);
    expect(data).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeRecipe(data);
    expect(back.title).toBe(cake.title);
    expect(back.ingredients).toEqual(cake.ingredients);
    expect(back.secretNotes).toBe(cake.secretNotes);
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
});

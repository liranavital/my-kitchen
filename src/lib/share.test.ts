import { describe, expect, it } from 'vitest';
import { recipeToShareText, whatsappUrl } from './share';
import { SEED_RECIPES } from '../data/seed';

const salad = { ...SEED_RECIPES.find((r) => r.id === 'seed-israeli-salad')!, createdAt: 0, updatedAt: 0 };

describe('recipeToShareText', () => {
  it('includes title, ingredients, steps and the secret', () => {
    const text = recipeToShareText(salad);
    expect(text).toContain('*סלט ישראלי קצוץ דק*');
    expect(text).toContain('• 4 מלפפונים');
    expect(text).toContain('1. קוצצים');
    expect(text).toContain('הסוד של אמא');
  });
  it('shares scaled quantities', () => {
    const text = recipeToShareText(salad, 8);
    expect(text).toContain('• 8 מלפפונים');
    expect(text).toContain('🍽️ 8 מנות');
  });
  it('builds a wa.me link', () => {
    expect(whatsappUrl('שלום עולם')).toBe('https://wa.me/?text=%D7%A9%D7%9C%D7%95%D7%9D%20%D7%A2%D7%95%D7%9C%D7%9D');
  });
});

import { describe, expect, it } from 'vitest';
import { ingredientsForStep } from './stepIngredients';
import { mentions } from './ingredientName';

const shakshuka = ['3 כפות שמן זית', '1 בצל בינוני קצוץ', '4 שיני שום פרוסות', '6 עגבניות בשלות מאוד, מגוררות', '6 ביצים', 'מלח ופלפל שחור לפי הטעם'];

describe('mentions', () => {
  it('finds an ingredient with Hebrew prefixes and plural/singular forms', () => {
    expect(mentions('מטגנים את הבצל', 'בצל')).toBe(true);
    expect(mentions('מוסיפים את העגבניות', 'עגבניות')).toBe(true);
    expect(mentions('שוברים ביצה אחת', 'ביצים')).toBe(true);
    expect(mentions('מחממים בשמן', 'שמן זית')).toBe(true);
    expect(mentions('מערבבים היטב', 'ביצים')).toBe(false);
  });
});

describe('ingredientsForStep', () => {
  it('returns the scaled ingredient lines used in a step', () => {
    expect(ingredientsForStep('מחממים שמן זית במחבת ומטגנים את הבצל 5 דקות.', shakshuka)).toEqual(['3 כפות שמן זית', '1 בצל בינוני קצוץ']);
    expect(ingredientsForStep('שוברים לתוכן את הביצים וממליחים', shakshuka)).toEqual(['6 ביצים']);
    expect(ingredientsForStep('מגישים חם', shakshuka)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { cleanLine, parseRecipeText } from './smartPaste';

describe('cleanLine', () => {
  it('strips bullets, numbering, emoji and WhatsApp markup', () => {
    expect(cleanLine('• 2 כוסות קמח')).toBe('2 כוסות קמח');
    expect(cleanLine('1. מחממים תנור')).toBe('מחממים תנור');
    expect(cleanLine('1.5 כוסות מים')).toBe('1.5 כוסות מים');
    expect(cleanLine('🥚 3 ביצים')).toBe('3 ביצים');
    expect(cleanLine('*מצרכים:*')).toBe('מצרכים:');
  });
});

describe('parseRecipeText', () => {
  it('splits a recipe with headings', () => {
    const text = `*עוגת גבינה של אמא* 🍰
ל-10 מנות

מצרכים:
- 500 גרם גבינה לבנה
- 4 ביצים
- חצי כוס סוכר

אופן ההכנה:
1. מחממים תנור ל-170 מעלות.
2. מערבבים הכל בקערה.
3. אופים 50 דקות.

טיפ: להשאיר בתנור כבוי עם דלת פתוחה כדי שלא תשקע.`;
    const r = parseRecipeText(text);
    expect(r.title).toBe('עוגת גבינה של אמא');
    expect(r.servings).toBe(10);
    expect(r.ingredients).toEqual(['500 גרם גבינה לבנה', '4 ביצים', 'חצי כוס סוכר']);
    expect(r.steps).toEqual(['מחממים תנור ל-170 מעלות.', 'מערבבים הכל בקערה.', 'אופים 50 דקות.']);
    expect(r.notes).toContain('להשאיר בתנור כבוי');
  });

  it('guesses ingredients and steps without headings', () => {
    const text = `פסטה ברוטב עגבניות
חבילת פסטה
3 כפות שמן זית
2 שיני שום
מבשלים את הפסטה לפי ההוראות על האריזה
מטגנים את השום בשמן ומוסיפים רסק`;
    const r = parseRecipeText(text);
    expect(r.title).toBe('פסטה ברוטב עגבניות');
    expect(r.ingredients).toEqual(['חבילת פסטה', '3 כפות שמן זית', '2 שיני שום']);
    expect(r.steps).toHaveLength(2);
  });

  it('handles steps that follow ingredients without a heading', () => {
    const r = parseRecipeText(`רכיבים
2 כוסות אורז
3 כוסות מים
מבשלים את האורז במים 20 דקות על אש קטנה`);
    expect(r.ingredients).toEqual(['2 כוסות אורז', '3 כוסות מים']);
    expect(r.steps).toEqual(['מבשלים את האורז במים 20 דקות על אש קטנה']);
  });

  it('accepts inline ingredient list after the heading', () => {
    const r = parseRecipeText('סלט\nמצרכים: עגבנייה, מלפפון, בצל\nהכנה: קוצצים הכל ומתבלים');
    expect(r.ingredients).toEqual(['עגבנייה', 'מלפפון', 'בצל']);
    expect(r.steps).toEqual(['קוצצים הכל ומתבלים']);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { photoToSend, recipeLinkText, recipeToShareText, whatsappUrl } from './share';
import { FIXTURES } from '../test/fixtures';

const salad = { ...FIXTURES.find((r) => r.id === 'seed-israeli-salad')!, createdAt: 0, updatedAt: 0 };

describe('photoToSend', () => {
  afterEach(() => vi.unstubAllGlobals());
  const photo = { title: 'עוגה 1/2 של סבתא', image: `data:image/jpeg;base64,${btoa('תמונה'.replace(/./g, 'x'))}` };
  it('התמונה כמו שהיא, בשם של המתכון', async () => {
    vi.stubGlobal('navigator', { canShare: () => true });
    const file = photoToSend(photo)!.files![0];
    expect([file.name, file.type, await file.text()]).toEqual(['עוגה 1 2 של סבתא.jpg', 'image/jpeg', 'xxxxx']);
    expect(photoToSend({ title: 'מרק' })).toBeNull();
  });
  it('טלפון שלא יודע לשלוח תמונות: לא מציעים', () => {
    vi.stubGlobal('navigator', {});
    expect(photoToSend(photo)).toBeNull();
    vi.stubGlobal('navigator', { canShare: () => false });
    expect(photoToSend(photo)).toBeNull();
  });
});

describe('recipeToShareText', () => {
  it('includes title, ingredients and steps, and signs with her name', () => {
    const text = recipeToShareText(salad);
    expect(text).toContain('*סלט ישראלי קצוץ דק*');
    expect(text).toContain('• 4 מלפפונים');
    expect(text).toContain('1. קוצצים');
    expect(text).toContain('נשלח באהבה מהמטבח של');
  });
  it('her notes are private: they leave the book only when she asks', () => {
    expect(salad.notes.length).toBeGreaterThan(5);
    expect(recipeToShareText(salad)).not.toContain(salad.notes);
    expect(recipeToShareText(salad, salad.servings, true)).toContain(`טיפ ממני:* ${salad.notes}`);
  });
  it('shares scaled quantities', () => {
    const text = recipeToShareText(salad, 8);
    expect(text).toContain('• 8 מלפפונים');
    expect(text).toContain('🍽️ 8 מנות');
  });
  it('כמות שכתובה בתוך ההכנה לא הוכפלה, ואומרים את זה גם למי שמקבלת', () => {
    const cake = { ...salad, servings: 4, ingredients: ['2 כוסות קמח'], steps: ['מערבבים 2 כוסות קמח.', 'אופים 40 דקות.'] };
    expect(recipeToShareText(cake, 8)).toContain('*אופן ההכנה:*\n_כמויות שכתובות כאן, בתוך ההכנה, הן ל-4 מנות._\n1. ');
    expect(recipeToShareText(cake)).not.toContain('בתוך ההכנה');
    expect(recipeToShareText({ ...cake, steps: ['אופים 40 דקות.'] }, 8)).not.toContain('בתוך ההכנה');
    expect(recipeToShareText(cake, 1)).toContain('🍽️ מנה אחת');
  });
  it('מתכון שלא כתוב בו כמה מנות יוצאות: לא שולחים מספר שאף אחד לא כתב', () => {
    const cookies = { ...salad, servings: 4, servingsGuessed: true as const, ingredients: ['2 כוסות קמח'], steps: ['מערבבים 2 כוסות קמח.'] };
    expect(recipeToShareText(cookies)).not.toMatch(/מנות|🍽️/);
    const double = recipeToShareText(cookies, 8);
    expect(double).toContain('🍽️ כמות כפולה');
    expect(double).toContain('• 4 כוסות קמח');
    expect(double).toContain('הן כמו במתכון המקורי._');
    expect(double).not.toContain('מנות');
  });
  it('never holds a link into the app: whoever gets it needs no app, and a long code looks like a scam', () => {
    expect(recipeToShareText(salad)).not.toMatch(/https?:|#\/import/);
  });
  it('explains the link that is sent to someone who has the book', () => {
    expect(recipeLinkText(salad, 'https://x.example.com/#/import/abc')).toBe('שלחתי לך מתכון לספר שלך: *סלט ישראלי קצוץ דק*\nלוחצים על הקישור, והוא נכנס לספר:\nhttps://x.example.com/#/import/abc');
  });
  it('builds a wa.me link', () => {
    expect(whatsappUrl('שלום עולם')).toBe('https://wa.me/?text=%D7%A9%D7%9C%D7%95%D7%9D%20%D7%A2%D7%95%D7%9C%D7%9D');
  });
});

import { describe, expect, it } from 'vitest';
import { adjustUnit, ratio, readUnit } from './units';

describe('readUnit', () => {
  it('מזהה יחידה שלמה, בכל סוג של גרשיים', () => {
    for (const s of ['ק"ג קמח', 'ק״ג קמח', 'ק”ג קמח']) expect(readUnit(s)?.unit.kind, s).toBe('kilo');
    for (const s of ["ג' קמח", 'ג׳ קמח', 'גרם קמח']) expect(readUnit(s)?.unit.kind, s).toBe('gram');
    expect(readUnit('כפית מלח')?.unit.kind).toBe('tsp');
    expect(readUnit('כוסמין')).toBeNull();
    expect(readUnit('כפתור')).toBeNull();
    expect(readUnit('גזרים')?.form).toBe('גזרים');
  });
});

describe('adjustUnit', () => {
  it('יחיד ורבים, עם התארים שאחרי השם', () => {
    const cases: [string, number, string][] = [
      ['כוס סוכר', 2, 'כוסות סוכר'],
      ['כפות סוכר', 0.5, 'כף סוכר'],
      ['גבעולי סלרי', 1, 'גבעול סלרי'],
      ['ענף רוזמרין', 3, 'ענפי רוזמרין'],
      ['ענף', 3, 'ענפים'],
      ['קופסאות טונה', 1, 'קופסת טונה'],
      ['קופסת טונה', 2, 'קופסאות טונה'],
      ['חבילות', 1, 'חבילה'],
      ['בצל גדול קצוץ', 2, 'בצלים גדולים קצוצים'],
      ['ביצים שטופות', 1, 'ביצה שטופה'],
      ['בצל מגורר וסחוט', 2, 'בצלים מגוררים וסחוטים'],
      ['עגבניות בשלות', 1, 'עגבנייה בשלה'],
      ['כף גדושה סוכר', 2, 'כפות גדושות סוכר'],
      ['פלפל ירוק חריף', 1.5, 'פלפלים ירוקים חריפים'],
      ['תפוחי אדמה גדולים', 1, 'תפוח אדמה גדול'],
      // התואר של הקמח ולא של הכוס
      ['כוס קמח לבן', 2, 'כוסות קמח לבן'],
      // כבר מתאים, או מילה לא מוכרת: כמו שנכתב
      ['כרעיים עוף', 3, 'כרעיים עוף'],
      ['אבוקדו בשל', 2, 'אבוקדו בשל'],
    ];
    for (const [text, qty, expected] of cases) expect(adjustUnit(text, qty), `${qty} ${text}`).toBe(expected);
  });
});

describe('ratio', () => {
  it('ממיר רק בין יחידות של אותו דבר', () => {
    expect(ratio('cup', 'tbsp')).toBe(16);
    expect(ratio('tbsp', 'tsp')).toBe(3);
    expect(ratio('kilo', 'gram')).toBe(1000);
    expect(ratio('liter', 'ml')).toBe(1000);
    expect(ratio('gram', 'tbsp')).toBeNull();
    expect(ratio('pack', 'pack')).toBeNull();
  });
});

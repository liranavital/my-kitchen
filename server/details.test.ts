import { describe, expect, it } from 'vitest';
import { detailsIn, isBareTime, isDetail } from './details';
import type { Line } from './pageLines';

const read = (...texts: string[]) => JSON.parse(JSON.stringify(detailsIn(texts.map((text): Line => ({ text, level: 0, link: false, numbered: false })))));

describe('מנות וזמנים שכתובים ליד המתכון', () => {
  it.each<[string, string[], object]>([
    ['בשורה אחת', ['זמן הכנה: 20 דקות | זמן אפייה: 40 דקות | 6 מנות'], { prepMinutes: 20, cookMinutes: 40, servings: 6 }],
    ['הערך מתחת לתווית', ['זמן הכנה', 'רבע שעה', 'זמן בישול', '40 דקות', 'מנות', '4'], { prepMinutes: 15, cookMinutes: 40, servings: 4 }],
    ['הערך מעל התווית', ['15 דק׳', 'זמן עבודה', '45 דק׳', 'זמן כולל', '8', 'מנות'], { prepMinutes: 15, cookMinutes: 30, servings: 8 }],
    ['זמן קירור הוא לא זמן בישול', ['זמן הכנה: 10 דקות', 'זמן קירור: 4 שעות'], { prepMinutes: 10 }],
    ['מצרך הוא לא זמן', ['2 כפיות אבקת אפייה', 'דג אפוי בתנור', '15 זיתים'], {}],
    ['טקסט רגיל', ['סבתא הכינה את זה כל שבת'], {}],
  ])('%s', (_name, lines, want) => expect(read(...lines)).toEqual(want));

  it('מבחין בין שורה של פרטים למצרך או שלב', () => {
    for (const t of ['זמן הכנה: 20 דקות', '6 מנות', '25 דקות', 'רמת קושי: קלה']) expect([t, isDetail(t)]).toEqual([t, true]);
    for (const t of ['2 כפיות אבקת אפייה', '6 ביצים', 'מבשלים 20 דקות', 'חצי כוס מים']) expect([t, isDetail(t)]).toEqual([t, false]);
  });

  it('"שעה במקרר" הוא זמן בלי תווית, ולכן בתוך ההכנה הוא שלב', () => {
    expect(isBareTime('שעה במקרר')).toBe(true);
    expect(isBareTime('20 דקות זמן הכנה')).toBe(false);
  });
});

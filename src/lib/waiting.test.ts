import { describe, expect, it } from 'vitest';
import { readyIn, sharedTime, timeLabel, timeParts, waitingOf } from './waiting';

const wait = (...steps: string[]) => waitingOf(steps);

describe('זמן שהמתכון מחכה', () => {
  it('מחבר את כל התפיחות והקירורים', () => {
    expect(wait('מכסים ומתפיחים כשעה וחצי, עד שהבצק מכפיל את עצמו.', 'קולעים חלות.', 'מתפיחים עוד 30 דקות.')).toEqual({ minutes: 120, overnight: false, days: 0 });
    expect(wait('מצננים במקרר לפחות 6 שעות לפני שפורסים')).toEqual({ minutes: 360, overnight: false, days: 0 });
    expect(wait('מכסים ומשאירים 3 שעות על השיש')).toEqual({ minutes: 180, overnight: false, days: 0 });
  });

  it('לילה, או שמונה שעות ומעלה, אומר להתחיל ערב קודם', () => {
    for (const step of [
      'משרים את החומוס בהרבה מים קרים במשך הלילה, שוטפים ומסננים',
      'משרים את השעועית לילה שלם',
      'ביום חמישי בלילה משרים את השעועית במים רבים',
      'משרים את הגריסים מהערב',
      'משרים 8-12 שעות',
      'מקררים 12 שעות',
    ])
      expect(wait(step), step).toEqual({ minutes: 0, overnight: true, days: 0 });
  });

  it('בישול, אפייה ועצות לשמירה הם לא המתנה', () => {
    for (const step of [
      'מכסים ומבשלים שעתיים על אש קטנה מאוד',
      'משאירים על אש קטנה שעה',
      'אופים 45 דקות עד שמזהיב',
      'נשמר שבוע במקרר. טעים גם אחרי 48 שעות',
      'מגישים בארוחת לילה',
      'מצננים 10 דקות ופורסים',
      'מניחים בתבנית',
    ])
      expect(wait(step), step).toEqual({ minutes: 0, overnight: false, days: 0 });
  });

  it('משפט של המתנה לא נדבק לבישול שאחריו', () => {
    expect(wait('מתפיחים שעה. אופים 40 דקות בתנור.')).toEqual({ minutes: 60, overnight: false, days: 0 });
    expect(wait('מערבבים בידיים, ומשאירים במקרר חצי שעה')).toEqual({ minutes: 30, overnight: false, days: 0 });
    expect(wait('משאירים במקרר 20 דקות')).toEqual({ minutes: 20, overnight: false, days: 0 });
  });

  it('ימים שלמים, אבל לא כמה זמן זה נשמר', () => {
    expect(wait('טועמים אחרי 4 ימים. כשהם חמוצים מעבירים למקרר.')).toEqual({ minutes: 0, overnight: false, days: 4 });
    expect(wait('משאירים יומיים על השיש').days).toBe(2);
    expect(wait('ממתינים 5-7 ימים').days).toBe(5);
    expect(wait('נשמר במקרר 4 ימים', 'מחזיק שבוע', 'טעים יותר אחרי 2 ימים').days).toBe(0);
  });

  it('מתכון בלי שלבים', () => {
    expect(wait()).toEqual({ minutes: 0, overnight: false, days: 0 });
  });
});

describe('פירוט הזמן', () => {
  it('עבודה, בישול והמתנה', () => {
    expect(timeParts({ prepMinutes: 30, cookMinutes: 30 }, { minutes: 120, days: 0 })).toBe('30 דקות עבודה, 30 דקות על האש או בתנור, ועוד שעתיים המתנה');
    expect(timeParts({ prepMinutes: 10, cookMinutes: 25 }, { minutes: 0, days: 0 })).toBe('10 דקות עבודה, ועוד 25 דקות על האש או בתנור');
    expect(timeParts({ prepMinutes: 15, cookMinutes: 0 }, { minutes: 60, days: 0 })).toBe('15 דקות עבודה, ועוד שעה המתנה');
    expect(timeParts({ prepMinutes: 0, cookMinutes: 0 }, { minutes: 60, days: 0 })).toBe('ועוד שעה המתנה');
    expect(timeParts({ prepMinutes: 15, cookMinutes: 0 }, { minutes: 60, days: 4 })).toBe('15 דקות עבודה, ועוד 4 ימים המתנה');
    expect(timeParts({ prepMinutes: 15, cookMinutes: 0 }, { minutes: 0, days: 2 })).toBe('15 דקות עבודה, ועוד יומיים המתנה');
  });

  it('לא חוזר על מה שכבר כתוב בזמן הכולל', () => {
    expect(timeParts({ prepMinutes: 25, cookMinutes: 0 }, { minutes: 0, days: 0 })).toBe('');
    expect(timeParts({ prepMinutes: 0, cookMinutes: 0 }, { minutes: 0, days: 0 })).toBe('');
  });
});

describe('הזמן על הכרטיס', () => {
  const of = (prepMinutes: number, cookMinutes: number, ...steps: string[]) => ({ prepMinutes, cookMinutes, steps });
  const bread = of(30, 30, 'מתפיחים שעה וחצי', 'מתפיחים עוד 30 דקות');

  it('כולל את ההמתנה, אחרת מתחילים מאוחר מדי', () => {
    expect(timeLabel(bread)).toBe('כ-3 שעות');
    expect(timeLabel(of(10, 10, 'משאירים במקרר 40 דקות'))).toBe('כשעה');
    expect(timeLabel(of(25, 30, 'מתפיחים 4 שעות וחצי'))).toBe('כ-5 שעות וחצי');
    expect(timeLabel(of(20, 0, 'משאירים במקרר ללילה'))).toBe('מתחילים ערב קודם');
    expect(timeLabel(of(20, 0, 'משאירים יומיים על השיש'))).toBe('מוכן אחרי יומיים');
  });
  it('בלי המתנה זה הזמן שכתוב, ובלי זמן אין מה לכתוב', () => {
    expect(timeLabel(of(10, 25, 'מבשלים 25 דקות'))).toBe('35 דקות');
    expect(timeLabel(of(0, 0, 'מערבבים'))).toBe('');
  });
  it('בשליחה ההמתנה בנפרד: מתכון שחוזר לספר לא סופר אותה פעמיים', () => {
    expect(sharedTime(bread)).toBe('שעה · המתנה: שעתיים');
    expect(sharedTime(of(10, 25, 'מבשלים 25 דקות'))).toBe('35 דקות');
  });
  it('"מוכן תוך" רק למה שבאמת אפשר לאכול אז', () => {
    expect(readyIn(of(10, 10, 'מבשלים 10 דקות'))).toBe(20);
    expect(readyIn(bread)).toBeNull();
    expect(readyIn(of(15, 0, 'משאירים במקרר ללילה'))).toBeNull();
  });
});

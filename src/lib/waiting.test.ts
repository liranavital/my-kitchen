import { describe, expect, it } from 'vitest';
import { timeParts, waitingOf } from './waiting';

const wait = (...steps: string[]) => waitingOf(steps);

describe('זמן שהמתכון מחכה', () => {
  it('מחבר את כל התפיחות והקירורים', () => {
    expect(wait('מכסים ומתפיחים כשעה וחצי, עד שהבצק מכפיל את עצמו.', 'קולעים חלות.', 'מתפיחים עוד 30 דקות.')).toEqual({ minutes: 120, overnight: false });
    expect(wait('מצננים במקרר לפחות 6 שעות לפני שפורסים')).toEqual({ minutes: 360, overnight: false });
    expect(wait('מכסים ומשאירים 3 שעות על השיש')).toEqual({ minutes: 180, overnight: false });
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
      expect(wait(step), step).toEqual({ minutes: 0, overnight: true });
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
      expect(wait(step), step).toEqual({ minutes: 0, overnight: false });
  });

  it('משפט של המתנה לא נדבק לבישול שאחריו', () => {
    expect(wait('מתפיחים שעה. אופים 40 דקות בתנור.')).toEqual({ minutes: 60, overnight: false });
    expect(wait('מערבבים בידיים, ומשאירים במקרר חצי שעה')).toEqual({ minutes: 30, overnight: false });
    expect(wait('משאירים במקרר 20 דקות')).toEqual({ minutes: 20, overnight: false });
  });

  it('מתכון בלי שלבים', () => {
    expect(wait()).toEqual({ minutes: 0, overnight: false });
  });
});

describe('פירוט הזמן', () => {
  it('עבודה, בישול והמתנה', () => {
    expect(timeParts({ prepMinutes: 30, cookMinutes: 30 }, 120)).toBe('30 דקות עבודה, 30 דקות על האש או בתנור, ועוד שעתיים המתנה');
    expect(timeParts({ prepMinutes: 10, cookMinutes: 25 }, 0)).toBe('10 דקות עבודה, ועוד 25 דקות על האש או בתנור');
    expect(timeParts({ prepMinutes: 15, cookMinutes: 0 }, 60)).toBe('15 דקות עבודה, ועוד שעה המתנה');
    expect(timeParts({ prepMinutes: 0, cookMinutes: 0 }, 60)).toBe('ועוד שעה המתנה');
  });

  it('לא חוזר על מה שכבר כתוב בזמן הכולל', () => {
    expect(timeParts({ prepMinutes: 25, cookMinutes: 0 }, 0)).toBe('');
    expect(timeParts({ prepMinutes: 0, cookMinutes: 0 }, 0)).toBe('');
  });
});

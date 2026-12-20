/**
 * פרטים "אמיתיים" בשמיים של מסך הבית: צורת הירח לפי התאריך העברי (היום בחודש = מופע הירח),
 * נרות חנוכה לפי הלילה, ונרות שבת בערב שבת.
 */
import { hebrewDate, nextHoliday } from './hebcal';

const SYNODIC = 29.53;

/**
 * נתיב SVG של החלק המואר של הירח (מרכז 0,0, רדיוס r).
 * יום 1 בחודש העברי ≈ מולד (ירח חדש), יום 15 ≈ ירח מלא. בחצי הכדור הצפוני: במילוי – מואר מימין.
 */
export function moonPath(hebrewDay: number, r: number): { d: string; lit: number } {
  const age = Math.max(0, Math.min(SYNODIC, hebrewDay - 1 + 0.5));
  const k = Math.cos((2 * Math.PI * age) / SYNODIC); // 1 = חדש, -1 = מלא
  const rx = Math.abs(k) * r;
  const lit = (1 - k) / 2;
  const waxing = age < SYNODIC / 2;
  const sweepOuter = waxing ? 1 : 0;
  const sweepInner = waxing ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
  const f = (n: number) => Math.round(n * 10) / 10;
  return {
    d: `M0,${-r}A${r},${r} 0 0,${sweepOuter} 0,${r}A${f(rx)},${r} 0 0,${sweepInner} 0,${-r}Z`,
    lit,
  };
}

export function hebrewDayOfMonth(d: Date): number {
  return hebrewDate(d).day;
}

/** כמה נרות חנוכה דולקים הערב (0 אם לא חנוכה). היום העברי מתחיל בשקיעה. */
export function hanukkahCandlesTonight(d: Date): number {
  const evening = d.getHours() >= 16;
  if (!evening) return 0;
  const m = nextHoliday(d, 1);
  if (!m || m.occasion.id !== 'hanukkah') return 0;
  if (m.daysUntil === 1) return 1; // ערב החג – נר ראשון
  if (m.daysUntil === 0 && m.dayOf && m.dayOf <= 7) return m.dayOf + 1;
  return 0;
}

/** ערב שבת: שישי מהשעה 16 */
/** שעה משוערת של צאת השבת בישראל לפי חודש (כולל שעון קיץ) */
const SHABBAT_END_HOUR = [17.5, 17.9, 18.4, 19.6, 20, 20.3, 20.3, 19.9, 19.2, 18.5, 17.4, 17.25];

/** מוצאי שבת: שבת כבר יצאה */
export function shabbatOver(d: Date): boolean {
  return d.getDay() === 6 && d.getHours() + d.getMinutes() / 60 >= SHABBAT_END_HOUR[d.getMonth()];
}

export function shabbatCandlesTonight(d: Date): boolean {
  return d.getDay() === 5 && d.getHours() >= 16;
}

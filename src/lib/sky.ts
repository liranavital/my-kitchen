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

const MINUTE = 60_000;
const RAD = Math.PI / 180;
/** מרכז הארץ. ההבדל בין צפון לדרום הוא דקות בודדות */
const [LAT, LON] = [32, 34.9];

/** זריחה ושקיעה בישראל, בדיוק של כמה דקות, בלי אינטרנט ובלי לדעת איפה היא */
export function sunTimes(d: Date): { sunrise: number; sunset: number } {
  const midnight = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const dayOfYear = (midnight - Date.UTC(d.getFullYear(), 0, 0)) / 86_400_000;
  const b = (2 * Math.PI * (dayOfYear - 81)) / 364;
  const equationOfTime = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const declination = 23.44 * RAD * Math.sin(b);
  const halfDay = Math.acos((Math.sin(-0.833 * RAD) - Math.sin(LAT * RAD) * Math.sin(declination)) / (Math.cos(LAT * RAD) * Math.cos(declination)));
  const noon = 12 * 60 - LON * 4 - equationOfTime;
  const half = (halfDay / RAD) * 4;
  return { sunrise: midnight + (noon - half) * MINUTE, sunset: midnight + (noon + half) * MINUTE };
}

/** כמה דקות אחרי השקיעה כבר חושך */
const NIGHTFALL = 35 * MINUTE;

export type SkySlot = 'morning' | 'day' | 'evening' | 'night';

export function skySlot(d: Date): SkySlot {
  const { sunrise, sunset } = sunTimes(d);
  const now = d.getTime();
  if (now < sunrise - 40 * MINUTE || now > sunset + NIGHTFALL) return 'night';
  if (now > sunset - 70 * MINUTE) return 'evening';
  return now < sunrise + 4 * 60 * MINUTE ? 'morning' : 'day';
}

/** הזמן להדליק: בחול בשקיעה, ובערב שבת לפניה */
const candlesTime = (d: Date) => sunTimes(d).sunset - (d.getDay() === 5 ? 40 * MINUTE : 0);

/** כמה נרות חנוכה דולקים הערב (0 אם לא חנוכה). היום העברי מתחיל בשקיעה. */
export function hanukkahCandlesTonight(d: Date): number {
  if (d.getTime() < candlesTime(d)) return 0;
  const m = nextHoliday(d, 1);
  if (!m || m.occasion.id !== 'hanukkah') return 0;
  if (m.daysUntil === 1) return 1; // ערב החג – נר ראשון
  if (m.daysUntil === 0 && m.dayOf && m.dayOf <= 7) return m.dayOf + 1;
  return 0;
}

/** מוצאי שבת: שבת כבר יצאה */
export const shabbatOver = (d: Date): boolean => d.getDay() === 6 && d.getTime() >= sunTimes(d).sunset + 42 * MINUTE;

/** ערב שבת, מהדלקת הנרות */
export const shabbatCandlesTonight = (d: Date): boolean => d.getDay() === 5 && d.getTime() >= candlesTime(d);

/**
 * היום שלפיו מציעים מה לבשל. שבת וחג נגמרים כשמחשיך, ולא בחצות:
 * בערב שבו פסח יוצא כבר לא מציעים מצה בריי.
 */
export function cookingDay(now: Date): Date {
  const holiday = nextHoliday(now, 0);
  const lastDay = !!holiday && holiday.dayOf === holiday.length;
  const over = now.getDay() === 6 ? shabbatOver(now) : lastDay && now.getTime() > sunTimes(now).sunset + NIGHTFALL;
  return over ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12) : now;
}

/** מה אומרים כשנכנסים הביתה. "לילה טוב" אומרים רק כשהולכים לישון */
export function greetingFor(d: Date): string {
  if (shabbatOver(d)) return 'שבוע טוב';
  if (d.getDay() === 6 || shabbatCandlesTonight(d)) return 'שבת שלום';
  const hour = d.getHours();
  if (hour >= 5 && hour < 12) return 'בוקר טוב';
  if (hour >= 12 && hour < 17) return 'צהריים טובים';
  return hour >= 17 && hour < 23 ? 'ערב טוב' : 'לילה טוב';
}

import type { Recipe } from '../types';
import { hebrewDate, isQuietDay, nextHoliday } from '../lib/hebcal';
import { isPassover } from '../lib/passover';
import { dayNumber } from '../lib/recommend';
import { shabbatCandlesTonight, shabbatOver, sunTimes } from '../lib/sky';

/** משפט חם ליום. נכתבו במיוחד לאפליקציה (לא ציטוטים), ומתאימים לכל יום בשנה */
export const DAILY_LINES: string[] = [
  'מטבח מלא בריחות הוא בית מלא באהבה.',
  'הסוד הכי טוב בכל מתכון הוא הידיים שמכינות אותו.',
  'יש מתכונים שכותבים על דף, ויש כאלה שנכתבים בלב.',
  'הריח מהמטבח הוא הדרך הכי קצרה הביתה.',
  'קצת מלח, קצת סבלנות, והרבה אהבה.',
  'שולחן מלא באנשים אהובים הוא המתכון הכי טוב שיש.',
  'היום יום טוב לבשל משהו שמזכיר את הילדות.',
  'מה שמבשלים באהבה נגמר עד הביס האחרון.',
  'גם ניסיון שלא הצליח הוא חלק מהמתכון.',
  'כל סיר שמבעבע מספר סיפור.',
  'הכי טעים כשמבשלים בשביל מי שאוהבים.',
  'את התבלין הכי חשוב מוסיפים בסוף: אהבה.',
  'בית מתחיל במטבח, וממשיך סביב השולחן.',
  'כשמבשלים לא ממהרים. נהנים מהדרך.',
  'כל ארוחה שלך היא חיבוק שאפשר לאכול.',
  'גם מתכון טוב, כמו פרח, נפתח עם הזמן.',
  'הטעמים של הילדות נשארים איתנו כל החיים.',
  'עוד מתכון, עוד זיכרון, עוד סיבה להתכנס.',
  'מטבח שמח עושה אוכל שמח.',
  'לבשל זו הדרך הכי טעימה להגיד "אני אוהבת אותך".',
  'היום מגיע לך לבשל רק את מה שאת הכי אוהבת.',
  'גם סיר מרק פשוט יכול לחמם לב שלם.',
  'הידיים זוכרות מתכונים שהראש כבר שכח.',
  'כל מתכון בספר הזה הוא חלק מהסיפור שלך.',
  'מתכון שעובר מיד ליד נעשה טעים יותר.',
  'לא צריך הרבה כדי לבשל טוב. רק לב פתוח.',
  'מה שמתבשל לאט, נזכר הרבה זמן.',
  'כל מנה שיוצאת מהמטבח שלך היא מתנה.',
  'טעם של בית לא קונים בחנות.',
  'סיר על האש, ופתאום גם יום רגיל נעים יותר.',
];

/** משפט היום: אותו משפט כל היום, ומתחלף בחצות */
export const lineOfTheDay = (date = new Date()): string => DAILY_LINES[dayNumber(date) % DAILY_LINES.length];

const ORDINAL = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני'];

const daysFrom = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12);

/** מה קורה עכשיו. היום העברי מתחלף בשקיעה, ובשבת רק כשהיא יוצאת */
interface Moment {
  now: Date;
  friday: boolean;
  shabbat: boolean;
  night: boolean;
}

/**
 * שורה מהחיים שלה, כשיש כזו: נר של חנוכה, חג, שבת, מה שבישלה אתמול.
 * היא מופיעה כבר בבוקר, כדי שתספיק להתכונן. כשאין: null, ואז מוצג משפט היום.
 */
export function contextLine(now: Date, recipes: Recipe[]): string | null {
  if (isQuietDay(now)) return null;
  const saturday = now.getDay() === 6;
  const friday = now.getDay() === 5;
  const night = saturday ? shabbatOver(now) : now.getTime() >= sunTimes(now).sunset;
  const shabbat = saturday ? !night : shabbatCandlesTonight(now);
  const moment = { now, friday, shabbat, night };
  const line = hanukkahLine(moment) ?? holidayLine(moment);
  if (line) return line;
  if (shabbat) return friday ? 'השבת נכנסה. שבת שלום ונעימה 🕯️' : 'שבת של מנוחה וטעמים טובים 🤍';
  if (friday) return isPassover(now) ? 'ערב שבת היום. שיהיה יום נעים 🕯️' : 'ערב שבת היום. זמן טוב לחלה 🕯️';
  return cookedYesterday(now, recipes);
}

/** הנר של הערב. בערב שבת מדליקים אותו לפני נרות השבת, ובשבת מחכים שתצא */
function hanukkahLine({ now, friday, shabbat, night }: Moment): string | null {
  const m = nextHoliday(now, 1);
  if (m?.occasion.id !== 'hanukkah') return null;
  const candle = m.dayOf ? m.dayOf + 1 : 1;
  if (candle > m.length) return night ? null : 'היום האחרון של חנוכה. חג אורים שמח 🕎';
  if (friday) return shabbat ? 'שבת שלום וחנוכה שמח 🕎' : `היום מדליקים נר ${ORDINAL[candle]} של חנוכה, לפני נרות השבת 🕎`;
  return `${shabbat ? 'במוצאי שבת' : 'הערב'} מדליקים נר ${ORDINAL[candle]} של חנוכה 🕎`;
}

function holidayLine({ now, friday, shabbat, night }: Moment): string | null {
  const tomorrow = holidayOn(daysFrom(now, 1));
  if (tomorrow?.enters && !night) {
    const when = friday ? 'הערב נכנסים שבת ו' : shabbat ? `במוצאי שבת ${tomorrow.enters} ` : `הערב ${tomorrow.enters} `;
    return `${when}${tomorrow.name}. ${tomorrow.wish} ${tomorrow.sign}`;
  }
  const holiday = night ? tomorrow : holidayOn(now);
  return holiday && `${shabbat ? 'שבת שלום ו' : ''}${holiday.greeting} ${holiday.sign}`;
}

interface Holiday {
  name: string;
  greeting: string;
  sign: string;
  /** ביום הראשון של החג: איך אומרים שהוא נכנס, ומה מאחלים */
  enters?: string;
  wish?: string;
}

/** החג שחל ביום הזה, בלי חנוכה, שיש לה שורה משלה */
function holidayOn(date: Date): Holiday | null {
  const { month, day } = hebrewDate(date);
  if (month === 'Tishri' && day === 22) return { name: 'שמחת תורה', greeting: 'חג שמחת תורה שמח', sign: '🌿', enters: 'נכנסת', wish: 'חג שמח' };
  // יום העצמאות נדחה ומוקדם יחד עם יום הזיכרון, ותמיד בא מיד אחריו
  if (month === 'Iyar' && day < 7 && isQuietDay(daysFrom(date, -1))) return { name: 'יום העצמאות', greeting: 'יום עצמאות שמח', sign: '🔥' };

  const m = nextHoliday(date, 0);
  if (!m || m.occasion.id === 'hanukkah') return null;
  const { id, label, greeting, emoji: sign } = m.occasion;
  const wish = id === 'rosh-hashana' || id === 'yom-kippur' ? greeting : 'חג שמח';
  if (id === 'pesach' && m.dayOf === 1) return { name: 'ליל הסדר', greeting, sign, enters: 'חוגגים את', wish };
  if (m.dayOf === 1) return { name: label, greeting, sign, enters: 'נכנס', wish };
  if (id === 'pesach' && m.dayOf === m.length) return { name: 'שביעי של פסח', greeting, sign, enters: 'נכנס', wish };
  return { name: label, greeting: id === 'rosh-hashana' ? greeting : 'מועדים לשמחה', sign };
}

/** שם ארוך לא נכנס בשתי שורות, ואז מוותרים על ההמשך או על כל השורה */
function cookedYesterday(now: Date, recipes: Recipe[]): string | null {
  const yesterday = daysFrom(now, -1).toDateString();
  const title = recipes.find((r) => r.lastCooked && new Date(r.lastCooked).toDateString() === yesterday)?.title;
  if (!title || title.length > 40) return null;
  return `אתמול בישלת ${title}${title.length > 26 ? '' : '. בטח היה טעים'} 🌸`;
}

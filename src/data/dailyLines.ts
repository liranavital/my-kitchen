/**
 * משפט חם ליום – מתחלף פעם ביום. נכתבו במיוחד לאפליקציה (לא ציטוטים).
 */
export const DAILY_LINES: string[] = [
  'מטבח מלא בריחות הוא בית מלא באהבה.',
  'הסוד הכי טוב בכל מתכון – הידיים שמכינות אותו.',
  'יש מתכונים שכותבים על דף, ויש כאלה שנכתבים בלב.',
  'הריח מהמטבח הוא הדרך הכי קצרה הביתה.',
  'קצת מלח, קצת סבלנות, והרבה אהבה.',
  'שולחן מלא באנשים אהובים – זה המתכון הכי טוב שיש.',
  'היום יום טוב לבשל משהו שמזכיר בית.',
  'מה שמבשלים באהבה נגמר עד הפירור האחרון.',
  'גם ניסיון שלא הצליח הוא חלק מהמתכון.',
  'כל סיר שמבעבע מספר סיפור.',
  'הכי טעים כשמבשלים בשביל מי שאוהבים.',
  'את התבלין הכי חשוב מוסיפים בסוף: אהבה.',
  'בית מתחיל במטבח, וממשיך סביב השולחן.',
  'אין ממהרים כשמבשלים – נהנים מהדרך.',
  'כל ארוחה שלך היא חיבוק שאפשר לאכול.',
  'כמו פרח – גם מתכון טוב פורח עם הזמן.',
  'הטעמים של הילדות נשארים איתנו כל החיים.',
  'עוד מתכון, עוד זיכרון, עוד סיבה להתכנס.',
  'מטבח שמח עושה אוכל שמח.',
  'בישול זה הדרך הכי טעימה להגיד "אני אוהבת אותך".',
  'היום מגיע לך לבשל רק את מה שאת הכי אוהבת.',
  'גם סיר מרק פשוט יכול לחמם לב שלם.',
  'הידיים זוכרות מתכונים שהראש כבר שכח.',
  'כל מתכון בספר הזה הוא חלק מהסיפור שלך.',
  'ריח של חלה ביום שישי – הרגע הכי יפה בשבוע.',
  'לא צריך הרבה כדי לבשל טוב – רק לב פתוח.',
  'מה שמתבשל לאט, נזכר הרבה זמן.',
  'כל מנה שיוצאת מהמטבח שלך היא מתנה.',
  'טעם של בית לא קונים בחנות.',
  'יום בלי ריח של בישול – זה רק יום רגיל.',
];

/** משפט היום – אותו משפט כל היום, משתנה בחצות */
export function lineOfTheDay(date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return DAILY_LINES[(day + date.getFullYear()) % DAILY_LINES.length];
}

import type { Recipe } from '../types';
import { hanukkahCandlesTonight, shabbatCandlesTonight } from '../lib/sky';
import { nextHoliday } from '../lib/hebcal';

const ORDINAL = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני'];

/**
 * שורה מהחיים שלה, כשיש כזו: נר של חנוכה, ערב שבת, מה שבישלה אתמול.
 * כשאין – null, ואז מוצג משפט היום.
 */
export function contextLine(now: Date, recipes: Recipe[]): string | null {
  const candles = hanukkahCandlesTonight(now);
  if (candles) return `הערב מדליקים נר ${ORDINAL[candles]} של חנוכה 🕎`;
  if (now.getDay() === 5) return shabbatCandlesTonight(now) ? 'שבת נכנסת – שבת שלום 🕯️' : 'ערב שבת היום – זמן טוב לחלה 🕯️';
  const holiday = nextHoliday(now, 1);
  if (holiday && holiday.daysUntil === 1 && holiday.occasion.id !== 'shabbat') return `מחר ${holiday.occasion.label} ${holiday.occasion.emoji}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString();
  const cookedYesterday = recipes.find((r) => r.lastCooked && new Date(r.lastCooked).toDateString() === yesterday);
  if (cookedYesterday) return `אתמול בישלת ${cookedYesterday.title} – בתאבון 🌸`;
  return null;
}

/**
 * הזמן שבו המתכון פשוט מחכה: בצק שתופח, שעועית במים, עוגה שמתייצבת במקרר.
 * הוא לא נספר בזמן העבודה ולא בזמן הבישול, ובלעדיו חלה נראית כמו שעה והיא יוצאת לשולחן אחרי שלוש.
 */
import type { Recipe } from '../types';
import { detectDurations, formatMinutes } from './timers';

const WAITS =
  /(?:^|[\s,(])ו?(?:ל|מ|ת)?(?:מתפיחים|התפיח|התפחה|תופח|תפיחה|משרים|השרות|השריה|מצננים|צנן|מקררים|קרר|קירור|מפשירים|הפשיר|משאירים|השאיר|מחכים|חכות|ממתינים|המתין|מניחים לבצק|נחה?|נוח|מנוחה|במקרר|במקפיא)(?=$|[\s,.)])/;
/** "משאירים על אש קטנה שעה" הוא בישול, ו"נשמר שבוע במקרר" הוא עצה */
const NOT_WAITING = /(?:^|[\s,(])(?:ו?מבשלים|לבשל|ו?אופים|לאפות|ו?מטגנים|לטגן|אש|להבה|נשמרת?|נשמרים|נשמרות|שומרים|מחזיקה?|מחזיקים|טעים יותר)(?=$|[\s,.)])/;
const OVERNIGHT = /(?:^|\s)(?:ב?משך |כל |ל|ב)?ה?לילה(?=$|[\s,.)])|(?:^|\s)(?:מ|ב)?ה?ערב (?:קודם|לפני)|(?:^|\s)יום (?:קודם|לפני|מראש)|(?:^|\s)מהערב(?=$|[\s,.)])/;

/** "טועמים אחרי 4 ימים", "משאירים יומיים בחלון" */
const DAYS = /(?:^|\s)(?:אחרי |כ-?)?(?:(\d{1,2})(?:-\d{1,2})? ימים|(יומיים)|(שבוע)|(שבועיים))(?=$|[\s,.)])/;
const daysIn = (sentence: string): number => {
  const m = sentence.match(DAYS);
  return !m ? 0 : m[1] ? Number(m[1]) : m[2] ? 2 : m[3] ? 7 : 14;
};

/** כמה דקות של צינון זה לא משהו שצריך לתכנן */
const WORTH_SAYING = 20 * 60;
const OVERNIGHT_SECONDS = 8 * 60 * 60;

export interface Waiting {
  /** בדקות, מעוגל: זו הערכה. 0 כשאין המתנה, או כשהיא של לילה */
  minutes: number;
  /** צריך להתחיל ערב קודם */
  overnight: boolean;
  /** ימים שלמים, כמו מלפפונים חמוצים */
  days: number;
}

export function waitingOf(steps: string[]): Waiting {
  let seconds = 0;
  let overnight = false;
  let days = 0;
  for (const sentence of steps.flatMap((s) => s.split(/[.!;\n]+/))) {
    if (NOT_WAITING.test(sentence)) continue;
    if (WAITS.test(sentence) || /(?:^|\s)אחרי \d/.test(sentence)) days += daysIn(sentence);
    if (!WAITS.test(sentence)) continue;
    if (OVERNIGHT.test(sentence)) {
      overnight = true;
      continue;
    }
    const long = detectDurations(sentence).filter((d) => d.seconds >= WORTH_SAYING);
    if (long.some((d) => d.seconds >= OVERNIGHT_SECONDS)) overnight = true;
    else for (const d of long) seconds += d.seconds;
  }
  const round = seconds < 60 * 60 ? 5 : 15;
  return { minutes: Math.round(seconds / 60 / round) * round, overnight, days };
}

/** "30 דקות עבודה, 30 דקות על האש או בתנור, ועוד שעתיים המתנה". ריק כשהזמן הכולל כבר אומר הכול */
export function timeParts({ prepMinutes, cookMinutes }: Pick<Recipe, 'prepMinutes' | 'cookMinutes'>, { minutes, days }: Pick<Waiting, 'minutes' | 'days'>): string {
  const wait = days > 0 ? (days === 1 ? 'יום' : days === 2 ? 'יומיים' : `${days} ימים`) : formatMinutes(minutes);
  const parts = [
    prepMinutes > 0 && `${formatMinutes(prepMinutes)} עבודה`,
    cookMinutes > 0 && `${formatMinutes(cookMinutes)} על האש או בתנור`,
    wait !== '' && `${wait} המתנה`,
  ].filter((part) => part !== false);
  if (parts.length === 1 && wait === '') return '';
  const last = parts.pop();
  return last ? [...parts, `ועוד ${last}`].join(', ') : '';
}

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
function daysIn(sentence: string): number {
  const [, days, twoDays, week, twoWeeks] = sentence.match(DAYS) ?? [];
  if (days) return Number(days);
  if (twoDays) return 2;
  if (week) return 7;
  return twoWeeks ? 14 : 0;
}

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

const daysText = (days: number) => (days === 1 ? 'יום' : days === 2 ? 'יומיים' : `${days} ימים`);

const waitText = ({ minutes, days }: Pick<Waiting, 'minutes' | 'days'>) => (days > 0 ? daysText(days) : formatMinutes(minutes));

/** "30 דקות עבודה, 30 דקות על האש או בתנור, ועוד שעתיים המתנה". ריק כשהזמן הכולל כבר אומר הכול */
export function timeParts({ prepMinutes, cookMinutes }: Pick<Recipe, 'prepMinutes' | 'cookMinutes'>, { minutes, days }: Pick<Waiting, 'minutes' | 'days'>): string {
  const wait = waitText({ minutes, days });
  const parts = [
    prepMinutes > 0 && `${formatMinutes(prepMinutes)} עבודה`,
    cookMinutes > 0 && `${formatMinutes(cookMinutes)} על האש או בתנור`,
    wait !== '' && `${wait} המתנה`,
  ].filter((part) => part !== false);
  if (parts.length === 1 && wait === '') return '';
  const last = parts.pop();
  return last && parts.length > 0 ? [...parts, `ועוד ${last}`].join(', ') : (last ?? '');
}

/** מסך הבית מצייר את כל הספר, והשלבים כמעט לא משתנים */
const known = new WeakMap<string[], Waiting>();
const waitingFor = (steps: string[]): Waiting => {
  let waiting = known.get(steps);
  if (!waiting) known.set(steps, (waiting = waitingOf(steps)));
  return waiting;
};

type Timed = Pick<Recipe, 'prepMinutes' | 'cookMinutes' | 'steps'>;
const handsOn = (r: Timed) => (r.prepMinutes || 0) + (r.cookMinutes || 0);

/** אפשר לאכול תוך כך וכך דקות, או null כשצריך לחכות */
export function readyIn(recipe: Timed): number | null {
  const { minutes, overnight, days } = waitingFor(recipe.steps);
  return minutes || overnight || days ? null : handsOn(recipe);
}

/** הזמן שכתוב על כרטיס, כולל ההמתנה: חלה היא "כ-3 שעות" ולא "שעה", אחרת היא מתחילה מאוחר מדי */
export function timeLabel(recipe: Timed): string {
  const { minutes, overnight, days } = waitingFor(recipe.steps);
  if (days) return `מוכן אחרי ${daysText(days)}`;
  if (overnight) return 'מתחילים ערב קודם';
  if (!minutes) return formatMinutes(handsOn(recipe));
  // זה ממילא בערך. "כ-5 שעות ו-25 דקות" נשמע כמו הבטחה
  const sum = handsOn(recipe) + minutes;
  const step = sum < 60 ? 5 : sum < 180 ? 15 : 30;
  const whole = formatMinutes(Math.round(sum / step) * step);
  return /^\d/.test(whole) ? `כ-${whole}` : `כ${whole}`;
}

/** לשליחה: העבודה וההמתנה בנפרד, כדי שמתכון שחוזר לספר לא יספור את ההמתנה פעמיים */
export function sharedTime(recipe: Timed): string {
  const time = formatMinutes(handsOn(recipe));
  const wait = waitText(waitingFor(recipe.steps));
  return time && wait ? `${time} · המתנה: ${wait}` : time;
}

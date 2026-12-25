/**
 * המלצות: "מה נבשל היום?" לפי מועדפים, עונה, חגים ומה שיש בבית.
 * כל שיקול מוסיף נקודות, והסיבה החזקה ביותר מוצגת לאמא במילים.
 */
import type { Recipe } from '../types';
import { daysUntilShabbat, featuredOccasion, holidaysNear, isMimouna, isQuietDay, isYomKippur, OCCASIONS, type Occasion } from './hebcal';
import { matchPantry } from './pantry';
import { offerable } from './passover';
import { holidaysOfDish, isShabbatDish, recipesForOccasion } from './search';
import { offSeason, seasonalReason } from './season';
import { cookingDay, shabbatCandlesTonight } from './sky';
import { readyIn } from './waiting';

export interface Suggestion {
  recipe: Recipe;
  /** סיבה אמיתית וקצרה: "מהאהובים שלך". ריק כשאין משהו מיוחד לומר */
  reason: string;
  score: number;
}

export interface SuggestOptions {
  now?: Date;
  /** מפתחות המצרכים שסומנו "יש לי" (ingredientKey מתוך pantry.ts) */
  have?: string[];
  limit?: number;
}

const DAY = 86_400_000;

/** מספר היום לפי השעון המקומי. מתחלף בחצות */
export function dayNumber(d: Date): number {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

/** מספר קבוע בין 0 ל-1 לכל מתכון ויום: מגוון בין ימים, בלי שההצעה תשתנה באמצע היום */
function luck(id: string, day: number): number {
  let h = 2166136261 ^ day;
  for (const ch of id) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

/** רחוק מזה, מאכל של חג הוא לא רעיון: סופגניות ביוני */
const HOLIDAY_AHEAD = 21;

/** מזהה מאכל של חג שלא עכשיו: כבר נגמר, או רחוק. מופלטה רק במימונה, כי לפניה פסח */
export function notItsHoliday(now: Date): (recipe: Recipe) => boolean {
  const day = cookingDay(now);
  const near = new Set(holidaysNear(day, HOLIDAY_AHEAD).map((m) => m.occasion.id));
  if (isMimouna(day)) near.add('mimouna');
  return (recipe) => {
    const holidays = holidaysOfDish(recipe);
    if (!holidays) return false;
    return holidays.length > 0 ? !holidays.some((id) => near.has(id)) : near.size === 0;
  };
}

interface Moment {
  occasion: Occasion;
  /** כמה נקודות מקבל מתכון שמתאים */
  points: number;
  /** החג כאן או ממש מתקרב, ולכן תמיד מוצע גם משהו שלו */
  now: boolean;
}

/** למה מתכוננים עכשיו. חג, ולידו גם שבת, מיום חמישי ועד שהיא נכנסת: אחרי זה מה שהוכן הוכן */
function momentsOf(now: Date): Moment[] {
  const day = cookingDay(now);
  const featured = featuredOccasion(day);
  const holiday = featured?.occasion.id === 'shabbat' ? null : featured;
  const preparing = daysUntilShabbat(day) <= 1 && day.getDay() !== 6 && !shabbatCandlesTonight(now);
  return [
    ...(isMimouna(day) ? [{ occasion: OCCASIONS.mimouna, points: 4, now: true }] : []),
    ...(holiday ? [{ occasion: holiday.occasion, points: 4, now: holiday.daysUntil <= 3 }] : []),
    ...(preparing ? [{ occasion: OCCASIONS.shabbat, points: 2.5, now: false }] : []),
  ];
}

const occasionReason = (label: string, id: string) => (id === 'yom-kippur' ? 'מתאים לערב יום כיפור' : `מתאים ל${label.replace(/^ה/, '')}`);

/**
 * הצעות להיום, הטובה ביותר קודם. קבוע לאורך היום, ומתחלף בחצות, וגם כששבת נכנסת וכששבת או חג יוצאים.
 * מה שכבר הוצע ראשון מתחילת השבוע יורד למטה. אחרת מתכון אהוב אחד היה מוצע כל יום.
 * מאכל של חג יורד מחוץ לחג, ובחג עצמו תמיד יש אחד כזה בין שלוש ההצעות הראשונות.
 * ביום כיפור אין הצעות, בימי צום ואבל אין סיבות שמחות, ובפסח אין חמץ.
 */
export function suggestForToday(recipes: Recipe[], { now = new Date(), have = [], limit = 3 }: SuggestOptions = {}): Suggestion[] {
  const offered = new Set<string>();
  for (let day = 0; day < now.getDay(); day++) {
    const earlier = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + day, 12);
    const [first] = rank(recipes, earlier, [], 1, offered);
    if (first) offered.add(first.recipe.id);
  }
  return rank(recipes, now, have, limit, offered);
}

function rank(book: Recipe[], now: Date, have: string[], limit: number, offered: Set<string>): Suggestion[] {
  if (isYomKippur(now)) return [];
  const recipes = offerable(book, now);
  const quiet = isQuietDay(now);
  const day = dayNumber(now);
  const farHoliday = notItsHoliday(now);
  const moments = momentsOf(now).map((m) => ({ ...m, fits: new Set(recipesForOccasion(recipes, m.occasion.id).filter((r) => !farHoliday(r))) }));
  const preparing = moments.some((m) => m.occasion.id === 'shabbat');
  const pantry = new Map((have.length ? matchPantry(recipes, have) : []).map((m) => [m.recipe.id, m]));

  const scored = recipes.map((recipe): Suggestion => {
    const reasons: [number, string][] = [];
    const hot = offSeason(recipe, now);
    // בשבת של קיץ מרק מהביל הוא לא "מתאים לשבת" לפני מנה קלילה
    const moment = moments.find((m) => m.fits.has(recipe) && !(m.occasion.id === 'shabbat' && hot));
    if (moment) reasons.push([moment.points, occasionReason(moment.occasion.label, moment.occasion.id)]);

    const match = pantry.get(recipe.id);
    if (match) {
      if (match.missing.length === 0) reasons.push([5, 'יש לך את כל המצרכים']);
      else if (match.score >= 0.6) reasons.push([3 * match.score, match.missing.length === 1 ? `חסר לך רק ${match.missing[0]}` : 'יש לך כמעט את הכול']);
      else reasons.push([match.score, '']);
    }

    const seasonal = seasonalReason(recipe, now);
    if (seasonal) reasons.push([1.6, seasonal]);
    if (recipe.favorite) reasons.push([1.5, 'מהאהובים שלך']);

    const daysSince = recipe.lastCooked ? (now.getTime() - recipe.lastCooked) / DAY : null;
    if (daysSince !== null && daysSince > 45) reasons.push([1.2, 'מזמן לא הכנת אותו']);

    const ready = readyIn(recipe);
    if (ready && ready <= 30) reasons.push([0.8, `מוכן תוך ${ready} דקות`]);
    // "מה לבשל" הוא קודם כול ארוחה
    if (recipe.categories.some((c) => c === 'mains' || c === 'soups')) reasons.push([1, '']);

    let score = reasons.reduce((sum, [points]) => sum + points, 0) + luck(recipe.id, day) * 2.5;
    if (offered.has(recipe.id)) score -= 10;
    if (hot) score -= 3;
    // נמוך גם ממה שכבר הוצע השבוע
    if (farHoliday(recipe)) score -= 12;
    if (!preparing && isShabbatDish(recipe)) score -= 4;
    if (daysSince !== null && daysSince < 3) score -= 20;
    else if (daysSince !== null && daysSince < 14) score -= 3;

    const [, reason] = reasons.filter(([, text]) => text).sort((a, b) => b[0] - a[0])[0] ?? [0, ''];
    return { recipe, reason: quiet ? '' : reason, score };
  });

  // בוחרים אחד אחד, ומעדיפים כל פעם סוג אחר וסיבה אחרת, כדי לא להציע שלושה מרקים
  const picked: Suggestion[] = [];
  const left = scored.sort((a, b) => b.score - a.score || a.recipe.id.localeCompare(b.recipe.id));
  const festive = moments.find((m) => m.now)?.fits;
  // הסופגניות כבר הוצעו ביום ראשון, ועדיין חנוכה. מה שבושל לפני יומיים כבר לא צריך להזכיר
  const reminds = ({ recipe }: Suggestion) => !!festive?.has(recipe) && !(recipe.lastCooked && now.getTime() - recipe.lastCooked < 3 * DAY);
  while (picked.length < limit && left.length) {
    if (picked.length === 1 && !festive?.has(picked[0].recipe)) {
      const reminder = left.findIndex(reminds);
      if (reminder >= 0) {
        picked.push(...left.splice(reminder, 1));
        continue;
      }
    }
    const recent = picked.slice(-2);
    const value = (s: Suggestion) => recent.reduce((v, p) => v - (p.recipe.categories[0] === s.recipe.categories[0] ? 2 : 0) - (s.reason && p.reason === s.reason ? 1 : 0), s.score);
    let best = 0;
    left.forEach((s, i) => {
      if (value(s) > value(left[best])) best = i;
    });
    picked.push(...left.splice(best, 1));
  }
  return picked;
}

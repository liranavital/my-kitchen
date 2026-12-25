/**
 * המלצות: "מה נבשל היום?" לפי מועדפים, עונה, חגים ומה שיש בבית.
 * כל שיקול מוסיף נקודות, והסיבה החזקה ביותר מוצגת לאמא במילים.
 */
import type { Recipe } from '../types';
import { featuredOccasion, isQuietDay, isYomKippur } from './hebcal';
import { matchPantry } from './pantry';
import { offerable } from './passover';
import { recipesForOccasion } from './search';
import { offSeason, seasonalReason } from './season';
import { shabbatOver } from './sky';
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

const occasionReason = (label: string, id: string) => (id === 'yom-kippur' ? 'מתאים לערב יום כיפור' : `מתאים ל${label.replace(/^ה/, '')}`);

/**
 * הצעות להיום, הטובה ביותר קודם. קבוע לאורך היום, ומתחלף בחצות.
 * מה שכבר הוצע ראשון מתחילת השבוע יורד למטה. אחרת מתכון אהוב אחד היה מוצע כל יום.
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
  const featured = featuredOccasion(now);
  const moment = featured?.occasion.id === 'shabbat' && shabbatOver(now) ? null : featured;
  const festive = new Set(moment ? recipesForOccasion(recipes, moment.occasion.id).map((r) => r.id) : []);
  const pantry = new Map((have.length ? matchPantry(recipes, have) : []).map((m) => [m.recipe.id, m]));

  const scored = recipes.map((recipe): Suggestion => {
    const reasons: [number, string][] = [];
    const hot = offSeason(recipe, now);
    // בשבת של קיץ מרק מהביל הוא לא "מתאים לשבת" לפני מנה קלילה
    const shabbat = moment?.occasion.id === 'shabbat';
    if (moment && festive.has(recipe.id) && !(shabbat && hot)) reasons.push([shabbat ? 2.5 : 4, occasionReason(moment.occasion.label, moment.occasion.id)]);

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
    if (daysSince !== null && daysSince < 3) score -= 20;
    else if (daysSince !== null && daysSince < 14) score -= 3;

    const [, reason] = reasons.filter(([, text]) => text).sort((a, b) => b[0] - a[0])[0] ?? [0, ''];
    return { recipe, reason: quiet ? '' : reason, score };
  });

  // בוחרים אחד אחד, ומעדיפים כל פעם סוג אחר וסיבה אחרת, כדי לא להציע שלושה מרקים
  const picked: Suggestion[] = [];
  const left = scored.sort((a, b) => b.score - a.score || a.recipe.id.localeCompare(b.recipe.id));
  while (picked.length < limit && left.length) {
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

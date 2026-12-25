/**
 * מה היה כתוב במתכון לפני שהשתנה. הגרסאות הקודמות שמורות בתוך הרשומה של המתכון עצמו:
 * הן נכתבות יחד איתו בפעולה אחת, יוצאות איתו מהספר וחוזרות איתו, ואין מה לנקות אחריהן.
 */
import type { Recipe } from '../types';
import { normalizeRecipe } from './recipe';

export interface PastVersion {
  /** מתי היא הוחלפה */
  until: number;
  recipe: Recipe;
}

/** איך גרסה כתובה בטלפון. תמונה היא הדבר הכבד, ולכן היא לא נכתבת שוב כשהיא לא השתנתה */
interface StoredVersion extends PastVersion {
  /** אותה תמונה כמו בגרסה שבאה אחריה */
  sameImage?: boolean;
}

/** רשומה של מתכון בספר */
export type RecipeRecord = Recipe & { past?: StoredVersion[] };

/** מספיק כדי שכמה תיקוני הערות לא ידחקו החוצה את הגרסה הטובה */
const KEEP = 5;

/** מה נחשב תוכן, ואיך קוראים לו על המסך. הלב ויומן הבישולים הם לא תוכן */
const PARTS: [string, (r: Recipe) => unknown][] = [
  ['השם', (r) => r.title],
  ['המצרכים', (r) => r.ingredients],
  ['ההכנה', (r) => r.steps],
  ['ההערות', (r) => r.notes.trim()],
  ['התמונה', (r) => r.image],
  ['המנות והזמנים', (r) => [r.servings, r.prepMinutes, r.cookMinutes]],
  ['הסיפור', (r) => [r.from, r.story]],
  ['הסוג', (r) => [r.categories, r.tags, r.occasions]],
];
const text = (part: unknown) => (typeof part === 'string' ? part : (JSON.stringify(part) ?? ''));

/** "המצרכים (5 במקום 1), ההערות", או ריק כשהתוכן זהה */
export const whatDiffers = (version: Recipe, now: Recipe): string =>
  PARTS.filter(([, part]) => text(part(version)) !== text(part(now)))
    .map(([name, part]) => {
      const [was, is] = [part(version), part(now)];
      // כמה שורות היו וכמה יש: ככה רואים מיד איפה חסר משהו. הרווחים קשיחים, כדי שהסוגריים לא יישברו בין שורות
      const counted = (name === 'המצרכים' || name === 'ההכנה') && Array.isArray(was) && Array.isArray(is) && was.length !== is.length;
      return counted ? `${name} (${was.length}\u00A0במקום\u00A0${is.length})` : name;
    })
    .join(', ');

export const sameContent = (a: Recipe, b: Recipe): boolean => whatDiffers(a, b) === '';

/** הגרסאות הקודמות שברשומה, מהאחרונה לראשונה */
export function readPast(record: unknown, current: Recipe): PastVersion[] {
  const past = (record as RecipeRecord | undefined)?.past;
  if (!Array.isArray(past)) return [];
  let image = current.image;
  return past.flatMap((v) => {
    const recipe = normalizeRecipe({ ...v?.recipe, ...(v?.sameImage && { image }) });
    if (!recipe) return [];
    image = recipe.image;
    return [{ until: Number(v.until) || recipe.updatedAt, recipe }];
  });
}

/** הרשומה החדשה של המתכון, עם מה שהיה כתוב בו עד עכשיו */
export function withPast(next: Recipe, current: Recipe, past: PastVersion[], now = Date.now()): RecipeRecord {
  const kept = [{ until: now, recipe: current }, ...past].filter((v) => !sameContent(v.recipe, next)).slice(0, KEEP);
  let image = next.image;
  const stored = kept.map(({ until, recipe }): StoredVersion => {
    const sameImage = recipe.image === image;
    image = recipe.image;
    return sameImage ? { until, recipe: { ...recipe, image: undefined }, sameImage } : { until, recipe };
  });
  return stored.length ? { ...next, past: stored } : next;
}

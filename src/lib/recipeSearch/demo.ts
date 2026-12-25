import { COLLECTION, type BookRecipe } from '../../data/recipes';
import type { CategoryId, Recipe, RecipeDraft } from '../../types';
import { cookFromHome, type HomeMatch } from '../basics';
import { holidaysNear, isYomKippur } from '../hebcal';
import { offerable } from '../passover';
import { notItsHoliday, suggestForToday } from '../recommend';
import { findRecipes, normalize, searchTerms } from '../search';
import { cookingDay } from '../sky';
import { timeLabel } from '../waiting';
import type { FoundRecipe, RecipeSearch } from './types';

/** מחפש במתכונים שכתובים בתוך האפליקציה. עובד תמיד, גם בלי אינטרנט */
export const demoSearch: RecipeSearch = {
  kind: 'demo',
  search: async (query) => searchCollection(query),
};

const asRecipes = (collection: BookRecipe[]) => collection.map((r): Recipe => ({ ...r, createdAt: 0, updatedAt: 0 }));
/** אותם אובייקטים בכל אות שמקלידים, כדי שהחיפוש לא יפענח את כל האוסף מחדש */
const ideas = asRecipes(COLLECTION);

export function searchCollection(query: string, collection?: BookRecipe[]): FoundRecipe[] {
  const recipes = collection ? asRecipes(collection) : ideas;
  const { recipes: found } = findRecipes(recipes, query);
  return (found.length > 0 ? found : anyWord(recipes, query)).map(toFound);
}

/** שום מתכון לא מכיל את כל המילים: מה שמתאים לפחות לאחת, וקודם מה שמתאים ליותר */
function anyWord(recipes: Recipe[], query: string): Recipe[] {
  const hits = new Map<Recipe, number>();
  for (const word of searchTerms(query)) {
    const { recipes: found, how } = findRecipes(recipes, word);
    if (how === 'exact') for (const r of found) hits.set(r, (hits.get(r) ?? 0) + 1);
  }
  return [...hits].sort((a, b) => b[1] - a[1]).map(([r]) => r);
}

/**
 * מתכונים של האפליקציה שמתאימים לחיפוש ועוד לא נמצאים בספר שלה.
 * book יכול לכלול גם את מה שהיא הוציאה, כדי שלא יוצע גם להחזיר אותו וגם להוסיף אותו.
 * typo: לסלוח גם על טעות הקלדה. רק כשאין בספר שום דבר קרוב, אחרת זה ניחוש על גבי ניחוש.
 * beyond: כמה קרוב מה שנמצא בספר (Found.fit). רעיון שמתאים רק לחלק מהמילים מוצע רק אם הוא קרוב יותר.
 */
export function ideasOutsideBook(query: string, book: Pick<Recipe, 'id' | 'title'>[], { limit = 4, typo = false, beyond = Infinity } = {}): Recipe[] {
  if (searchTerms(query).join('').length < 2) return [];
  const { recipes, how, fit } = findRecipes(ideas, query);
  if (how === 'inside' || (how === 'slip' && !typo) || (how === 'near' && fit <= beyond)) return [];
  return notIn(book, recipes).slice(0, limit);
}

/** "עוגיות לפסח" בחנוכה הן לא רעיון */
const onlyPesach = (r: Recipe) => !!r.occasions?.length && r.occasions.every((o) => o === 'pesach');
/** כמה רחוק מסתכלים כדי למצוא את החג הבא. בין שבועות לראש השנה עוברים כארבעה חודשים */
const NEXT_HOLIDAY = 150;

/** רעיונות שמתאימים לתאריך: בלי סופגניות ביוני. בדף של החגים, המאכלים של החג הבא */
function timely(pool: Recipe[], category: CategoryId, now: Date): Recipe[] {
  const day = cookingDay(now);
  const nearPesach = holidaysNear(day, 21).some((m) => m.occasion.id === 'pesach');
  const far = notItsHoliday(now);
  const fits = pool.filter((r) => r.categories.includes(category) && !far(r) && (nearPesach || !onlyPesach(r)));
  if (category !== 'holidays' || fits.length > 0) return fits;
  const coming = holidaysNear(day, NEXT_HOLIDAY).map((m) => pool.filter((r) => r.categories.includes(category) && r.occasions?.includes(m.occasion.id)));
  return coming.find((dishes) => dishes.length > 0) ?? [];
}

/** כמה רעיונות מסוג אחד, מתחלפים כל יום ומתאימים לעונה ולחג */
export const ideasFor = (category: CategoryId, book: Pick<Recipe, 'id' | 'title'>[], now: Date, limit = 3): Recipe[] =>
  suggestForToday(timely(notIn(book, ideas), category, now), { now, limit }).map((s) => s.recipe);

/** מה שיש באפליקציה ועוד לא בספר, ומתאים לימים האלה */
export function ideasNow(book: Pick<Recipe, 'id' | 'title'>[], now: Date): Recipe[] {
  if (isYomKippur(now)) return [];
  const far = notItsHoliday(now);
  return offerable(notIn(book, ideas), now).filter((r) => !far(r));
}

/**
 * רעיונות לפי מה שיש בבית: רק מה שכמעט אפשר לבשל, ורק עם הדבר העיקרי שסימנה, אם סימנה כזה.
 * far: בספר אין כלום עם מה שסימנה. אז גם מתכון עם דג שחסר בו הרבה עדיף על "לא מצאתי".
 */
export function ideasFromHome(have: string[], book: Pick<Recipe, 'id' | 'title'>[], now: Date, { limit = 3, far = false } = {}): HomeMatch[] {
  const { matches, close } = cookFromHome(ideasNow(book, now), have);
  if (!close) return far ? matches.filter((m) => m.main).slice(0, limit) : [];
  return matches.filter((m) => m.main || !matches.some((other) => other.main)).slice(0, limit);
}

function notIn(book: Pick<Recipe, 'id' | 'title'>[], recipes: Recipe[]): Recipe[] {
  const ids = new Set(book.map((r) => r.id));
  const titles = new Set(book.map((r) => normalize(r.title)));
  return recipes.filter((r) => !ids.has(r.id) && !titles.has(normalize(r.title)));
}

/** מתכון של האפליקציה, בלי הפרטים הפנימיים, מוכן לטופס */
export const draftOf = (r: Recipe): RecipeDraft => toFound(r).recipe!;

function toFound(r: Recipe): FoundRecipe {
  const { id, createdAt: _c, updatedAt: _u, cookedCount: _n, lastCooked: _l, favorite: _f, ...recipe } = r;
  delete (recipe as Partial<BookRecipe>).starter;
  return { id, title: r.title, site: 'מהרעיונות של האפליקציה', summary: [timeLabel(r), r.tags[0]].filter(Boolean).join(' · '), recipe: recipe satisfies RecipeDraft };
}

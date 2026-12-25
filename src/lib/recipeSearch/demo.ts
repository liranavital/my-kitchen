import { COLLECTION, type BookRecipe } from '../../data/recipes';
import type { CategoryId, Recipe, RecipeDraft } from '../../types';
import { nextHoliday } from '../hebcal';
import { suggestForToday } from '../recommend';
import { findRecipes, normalize, searchTerms } from '../search';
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
const nearPassover = (now: Date) => nextHoliday(now, 21)?.occasion.id === 'pesach';

/** כמה רעיונות מסוג אחד, מתחלפים כל יום ומתאימים לעונה ולחג */
export const ideasFor = (category: CategoryId, book: Pick<Recipe, 'id' | 'title'>[], now: Date, limit = 3): Recipe[] =>
  suggestForToday(notIn(book, ideas).filter((r) => r.categories.includes(category) && (nearPassover(now) || !r.occasions?.includes('pesach'))), { now, limit }).map((s) => s.recipe);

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

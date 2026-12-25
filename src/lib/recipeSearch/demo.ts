import { COLLECTION, type BookRecipe } from '../../data/recipes';
import type { Recipe, RecipeDraft } from '../../types';
import { normalize, scoreRecipe, searchRecipes } from '../search';
import { formatMinutes } from '../timers';
import type { FoundRecipe, RecipeSearch } from './types';

/** מחפש במתכונים שכתובים בתוך האפליקציה. עובד תמיד, גם בלי אינטרנט */
export const demoSearch: RecipeSearch = {
  kind: 'demo',
  search: async (query) => searchCollection(query),
};

export function searchCollection(query: string, collection: BookRecipe[] = COLLECTION): FoundRecipe[] {
  const recipes = collection.map((r): Recipe => ({ ...r, createdAt: 0, updatedAt: 0 }));
  const exact = searchRecipes(recipes, { query });
  return (exact.length > 0 ? exact : anyWord(recipes, query)).map(toFound);
}

/** שום מתכון לא מכיל את כל המילים: מה שמתאים לפחות לאחת, גם ביחיד במקום ברבים ("עוגות" מוצא "עוגת") */
function anyWord(recipes: Recipe[], query: string): Recipe[] {
  const stems = normalize(query)
    .split(' ')
    .map((w) => (w.length > 3 ? w.replace(/(?:ות|ימ|ה|ת)$/, '') : w))
    .filter((w) => w.length > 1);
  return recipes
    .map((r) => ({ r, score: stems.reduce((sum, w) => sum + scoreRecipe({ ...r, steps: [], notes: '' }, w), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.r);
}

function toFound(r: Recipe): FoundRecipe {
  const { id, createdAt: _c, updatedAt: _u, cookedCount: _n, lastCooked: _l, favorite: _f, ...recipe } = r;
  delete (recipe as Partial<BookRecipe>).starter;
  const minutes = formatMinutes(r.prepMinutes + r.cookMinutes);
  return { id, title: r.title, site: 'מהרעיונות של האפליקציה', summary: [minutes, ...r.tags.slice(0, 2)].filter(Boolean).join(' · '), recipe: recipe satisfies RecipeDraft };
}

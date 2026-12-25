import { categoryOf, type CategoryId, type Recipe } from '../types';
import { OCCASIONS, type OccasionId } from './hebcal';

const FINAL_LETTERS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/**
 * נרמול טקסט לחיפוש: הסרת ניקוד וטעמים, איחוד אותיות סופיות (כדי שהקלדה חלקית "עו" תמצא "עוף"),
 * הסרת גרשיים/מקפים ורווחים כפולים, ואותיות קטנות באנגלית.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[ךםןףץ]/g, (c) => FINAL_LETTERS[c])
    .replace(/["'״׳`]/g, '')
    .replace(/[-־_,.;:!?()]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchOptions {
  query?: string;
  category?: CategoryId | 'all';
  favoritesOnly?: boolean;
}

/** כמה טוב המתכון מתאים לשאילתה. 0 = לא מתאים. */
export function scoreRecipe(recipe: Recipe, query: string): number {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (terms.length === 0) return 1;
  const title = normalize(recipe.title);
  const ingredients = normalize(recipe.ingredients.join(' \n '));
  const labels = normalize([...recipe.categories.map((c) => categoryOf(c).label), ...recipe.tags].join(' '));
  const occasionLabels = (recipe.occasions ?? []).map((o) => OCCASIONS[o]?.label ?? '').join(' ');
  const extra = normalize(`${occasionLabels} ${recipe.from ?? ''} ${recipe.story ?? ''} ${recipe.steps.join(' ')} ${recipe.notes}`);

  let score = 0;
  for (const term of terms) {
    let best = 0;
    if (title.startsWith(term)) best = 10;
    else if (title.split(' ').some((w) => w.startsWith(term))) best = 8;
    else if (title.includes(term)) best = 6;
    else if (ingredients.split(/\s/).some((w) => w.startsWith(term) || w.startsWith(`ו${term}`))) best = 4;
    else if (ingredients.includes(term)) best = 3;
    else if (labels.includes(term)) best = 2;
    else if (extra.includes(term)) best = 1;
    if (best === 0) return 0; // כל המילים חייבות להימצא
    score += best;
  }
  return score;
}

/** מתכונים שמתאימים לחג: מסומנים בחג, או שהשם/הסיפור מזכיר אותו */
export function recipesForOccasion(recipes: Recipe[], id: OccasionId): Recipe[] {
  const occ = OCCASIONS[id];
  // מילה שלמה בלבד (עם אותיות שימוש: "לשבת", "בחנוכה") – כדי ש"תפוחי אדמה" לא ייחשב "תפוח" של ראש השנה
  const patterns = [occ.label, ...occ.keywords].map(
    (w) => new RegExp(`(^|\\s)[והבלמשכ]{0,2}${normalize(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|\\s)`),
  );
  return recipes.filter((r) => {
    if (r.occasions?.includes(id)) return true;
    const text = normalize(`${r.title} ${r.story ?? ''}`);
    return patterns.some((re) => re.test(text));
  });
}

/** סינון ומיון מתכונים לפי חיפוש, קטגוריה ומועדפים */
export function searchRecipes(recipes: Recipe[], opts: SearchOptions = {}): Recipe[] {
  const { query = '', category = 'all', favoritesOnly = false } = opts;
  const hasQuery = normalize(query).length > 0;
  return recipes
    .filter((r) => (category === 'all' || r.categories.includes(category)) && (!favoritesOnly || r.favorite))
    .map((r) => ({ r, score: scoreRecipe(r, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => {
      if (hasQuery && b.score !== a.score) return b.score - a.score;
      if (a.r.favorite !== b.r.favorite) return a.r.favorite ? -1 : 1;
      return b.r.updatedAt - a.r.updatedAt;
    })
    .map((x) => x.r);
}

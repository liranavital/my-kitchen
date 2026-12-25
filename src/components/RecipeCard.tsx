import type { Recipe } from '../types';
import { formatMinutes } from '../lib/timers';
import { navigate } from '../hooks/useHashRoute';
import FavButton from './FavButton';
import RecipeImage from './RecipeImage';

/**
 * פתיחת מתכון. התמונה שנלחצה "גדלה" אל דף המתכון (View Transitions, ספארי 18 ומעלה).
 * השם ניתן רק לתמונה שנלחצה, כדי שלא יהיו שני אלמנטים עם אותו שם.
 */
export function openRecipe(r: Recipe, from?: Element | null) {
  const img = from?.querySelector('.recipe-img') as HTMLElement | null;
  img?.style.setProperty('view-transition-name', 'recipe-art');
  navigate(`/recipe/${encodeURIComponent(r.id)}`);
}

export const totalMinutes = (r: Pick<Recipe, 'prepMinutes' | 'cookMinutes'>) => (r.prepMinutes || 0) + (r.cookMinutes || 0);

/** כרטיס מתכון: כל הכרטיס נלחץ, והלב הוא כפתור נפרד מעליו */
export default function RecipeCard({ recipe, onToggleFavorite }: { recipe: Recipe; onToggleFavorite: () => void }) {
  const total = totalMinutes(recipe);
  return (
    <article className="recipe-card">
      <button className="card-open" onClick={(e) => openRecipe(recipe, e.currentTarget)}>
        <RecipeImage recipe={recipe} />
        <span className="card-text">
          <span className="card-title">{recipe.title}</span>
          {total > 0 && <span className="card-meta">{formatMinutes(total)}</span>}
        </span>
      </button>
      <FavButton on={recipe.favorite} title={recipe.title} onToggle={onToggleFavorite} />
    </article>
  );
}

export function RecipeGrid({ recipes, onToggleFavorite }: { recipes: Recipe[]; onToggleFavorite: (r: Recipe) => void }) {
  return (
    <div className="recipe-grid">
      {recipes.map((r) => (
        <RecipeCard key={r.id} recipe={r} onToggleFavorite={() => onToggleFavorite(r)} />
      ))}
    </div>
  );
}

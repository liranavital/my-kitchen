import type { ReactNode } from 'react';
import type { Recipe } from '../../types';
import { openRecipe } from '../../components/RecipeCard';
import RecipeImage from '../../components/RecipeImage';

/** מתכון בשורה רחבה, עם סיבה או מה שחסר. children = פעולה נוספת מתחת */
export default function RecipeRow({ recipe, note, good = false, children }: { recipe: Recipe; note?: string; good?: boolean; children?: ReactNode }) {
  return (
    <li className="row-card">
      <button className="row-open" onClick={(e) => openRecipe(recipe, e.currentTarget)}>
        <RecipeImage recipe={recipe} />
        <span className="row-text">
          <strong>{recipe.title}</strong>
          {note && <span className={good ? 'row-note good' : 'row-note'}>{note}</span>}
        </span>
      </button>
      {children}
    </li>
  );
}

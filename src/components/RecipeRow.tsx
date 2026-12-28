import type { ReactNode } from 'react';
import type { Recipe } from '../types';
import { openRecipe } from './RecipeCard';
import RecipeImage from './RecipeImage';
import './recipe-row.css';

interface Props {
  recipe: Recipe;
  /** סיבה, או מה שחסר */
  note?: string;
  good?: boolean;
  /** למתכון שעוד לא בספר, ולכן אין לו דף לפתוח */
  onOpen?: () => void;
  /** פעולה נוספת מתחת */
  children?: ReactNode;
}

export default function RecipeRow({ recipe, note, good = false, onOpen, children }: Props) {
  return (
    <li className="row-card">
      <button className="row-open" onClick={(e) => (onOpen ? onOpen() : openRecipe(recipe, e.currentTarget))}>
        <RecipeImage recipe={recipe} lazy />
        <span className="row-text">
          <strong>{recipe.title}</strong>
          {note && <span className={good ? 'row-note good' : 'row-note'}>{note}</span>}
        </span>
      </button>
      {children}
    </li>
  );
}

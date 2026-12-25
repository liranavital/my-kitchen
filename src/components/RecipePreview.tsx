import type { ReactNode } from 'react';
import { isHeaderLine } from '../lib/scale';
import { timeLabel } from '../lib/waiting';
import { DEFAULT_CATEGORY, type RecipeDraft } from '../types';
import RecipeImage from './RecipeImage';
import Words from './Words';
import './recipe-preview.css';

/** מתכון שעוד לא בספר: רואים מה יש בו לפני שמחליטים. children = הפעולה, מתחת לשם */
export default function RecipePreview({ recipe, kicker, children }: { recipe: RecipeDraft; kicker?: string; children?: ReactNode }) {
  const ingredients = recipe.ingredients ?? [];
  const steps = recipe.steps ?? [];
  const time = timeLabel({ prepMinutes: recipe.prepMinutes ?? 0, cookMinutes: recipe.cookMinutes ?? 0, steps });
  const facts = [time, recipe.servings && `${recipe.servings} מנות`].filter(Boolean);
  return (
    <article className="preview">
      <RecipeImage recipe={{ ...recipe, title: recipe.title ?? '', categories: recipe.categories ?? [DEFAULT_CATEGORY] }} className="preview-img" />
      <div className="preview-body">
        {kicker && <p className="preview-kicker">{kicker}</p>}
        <h2>{recipe.title}</h2>
        {facts.length > 0 && <p className="hint">{facts.join(' · ')}</p>}
        {children}
        {ingredients.length > 0 && (
          <>
            <h3>מצרכים</h3>
            <ul className="preview-list">
              {ingredients.map((line, i) => (
                <li key={i} className={isHeaderLine(line) ? 'preview-part' : undefined}>
                  <Words>{line}</Words>
                </li>
              ))}
            </ul>
          </>
        )}
        {steps.length > 0 && (
          <>
            <h3>הכנה</h3>
            <ol className="preview-steps">
              {steps.map((s, i) => (
                <li key={i}>
                  <Words>{s}</Words>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </article>
  );
}

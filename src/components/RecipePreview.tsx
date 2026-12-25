import type { ReactNode } from 'react';
import { servingsText } from '../lib/portions';
import { isHeaderLine } from '../lib/scale';
import { cookSteps } from '../lib/steps';
import { timeLabel } from '../lib/waiting';
import { DEFAULT_CATEGORY, type RecipeDraft } from '../types';
import { IngredientText } from './IngredientList';
import RecipeImage from './RecipeImage';
import Words from './Words';
import './recipe-preview.css';

/** מתכון שעוד לא בספר: רואים מה יש בו לפני שמחליטים. children = הפעולה, מתחת לשם */
export default function RecipePreview({ recipe, kicker, children }: { recipe: RecipeDraft; kicker?: string; children?: ReactNode }) {
  const ingredients = recipe.ingredients ?? [];
  const steps = recipe.steps ?? [];
  const time = timeLabel({ prepMinutes: recipe.prepMinutes ?? 0, cookMinutes: recipe.cookMinutes ?? 0, steps });
  const facts = [time, recipe.servings && !recipe.servingsGuessed && servingsText(recipe.servings)].filter(Boolean).join(' · ');
  return (
    <article className="preview">
      <RecipeImage recipe={{ ...recipe, title: recipe.title ?? '', categories: recipe.categories ?? [DEFAULT_CATEGORY] }} className="preview-img" />
      <div className="preview-body">
        {kicker && <p className="preview-kicker">{kicker}</p>}
        <h2>{recipe.title}</h2>
        {facts && (
          <p className="hint">
            <Words>{facts}</Words>
          </p>
        )}
        {children}
        {ingredients.length > 0 && (
          <>
            <h3>מצרכים</h3>
            <ul className="preview-list">
              {ingredients.map((line, i) => (
                <li key={i} className={isHeaderLine(line) ? 'preview-part' : undefined}>
                  <IngredientText line={line} />
                </li>
              ))}
            </ul>
          </>
        )}
        {steps.length > 0 && (
          <>
            <h3>איך מכינים</h3>
            <ol className="steps">
              {cookSteps(steps).map((step, i, all) => (
                <li key={i}>
                  <span className="step-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    {step.section && step.section !== all[i - 1]?.section && <h4>{step.section}</h4>}
                    <p>
                      <Words>{step.text}</Words>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </article>
  );
}

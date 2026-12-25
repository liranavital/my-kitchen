import Words from './Words';
import { useState } from 'react';
import { savedTicks, saveTicks } from '../lib/portions';
import { isHeaderLine, scaleIngredients, splitAtAmount } from '../lib/scale';

/** רשימת המצרכים לפי מספר המנות. לחיצה על שורה מסמנת שכבר הוצאתי אותה, והסימון נשאר לאורך הבישול */
export default function IngredientList({ recipeId, ingredients, factor }: { recipeId: string; ingredients: string[]; factor: number }) {
  const [checked, setChecked] = useState<ReadonlySet<number>>(() => savedTicks(recipeId, ingredients));
  const toggle = (i: number) => {
    const next = new Set(checked);
    if (!next.delete(i)) next.add(i);
    setChecked(next);
    saveTicks(recipeId, ingredients, next);
  };
  return (
    <ul className="ingredients">
      {scaleIngredients(ingredients, factor).map((line, i) =>
        isHeaderLine(line) ? (
          <li key={i} className="ing-header">
            {line.replace(/[:：]$/, '')}
          </li>
        ) : (
          <li key={i}>
            <label className="ing">
              <input type="checkbox" checked={checked.has(i)} onChange={() => toggle(i)} />
              <span className="ing-check" aria-hidden="true" />
              <span className="ing-text">
                <IngredientText line={line} />
              </span>
            </label>
          </li>
        ),
      )}
    </ul>
  );
}

/** הכמות מודגשת, כדי שהעין תמצא אותה מיד תוך כדי מדידה */
export function IngredientText({ line }: { line: string }) {
  const [before, amount, after] = splitAtAmount(line) ?? [line, '', ''];
  return (
    <>
      <Words>{before}</Words>
      {amount && (
        <strong>
          <Words>{amount}</Words>
        </strong>
      )}
      <Words>{after}</Words>
    </>
  );
}

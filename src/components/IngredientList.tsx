import { useState } from 'react';
import { isHeaderLine, parseIngredient, scaleIngredients } from '../lib/scale';

/** רשימת המצרכים לפי מספר המנות. לחיצה על שורה מסמנת שכבר הוצאתי אותה */
export default function IngredientList({ ingredients, factor }: { ingredients: string[]; factor: number }) {
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const toggle = (i: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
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
  const { qty, rest } = parseIngredient(line);
  if (qty === null || !line.endsWith(rest)) return line;
  return (
    <>
      <strong>{line.slice(0, line.length - rest.length).trim()}</strong> {rest}
    </>
  );
}

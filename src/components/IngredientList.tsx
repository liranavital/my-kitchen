import { useState } from 'react';
import { isHeaderLine, scaleIngredients } from '../lib/scale';

/** רשימת מצרכים מחושבת לפי הפקטור, עם אפשרות לסמן מה כבר הוצאתי */
export default function IngredientList({ ingredients, factor, large = false }: { ingredients: string[]; factor: number; large?: boolean }) {
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const scaled = scaleIngredients(ingredients, factor);
  const toggle = (i: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  return (
    <ul className={`ingredients ${large ? 'large' : ''}`}>
      {scaled.map((line, i) =>
        isHeaderLine(line) ? (
          <li key={i} className="ing-header">
            {line.replace(/[:：]$/, '')}
          </li>
        ) : (
          <li key={i}>
            <label className={`ing ${checked.has(i) ? 'done' : ''}`}>
              <input type="checkbox" checked={checked.has(i)} onChange={() => toggle(i)} />
              <span className="check" aria-hidden="true" />
              <span className={`ing-text ${line !== ingredients[i] ? 'changed' : ''}`}>{line}</span>
            </label>
          </li>
        ),
      )}
    </ul>
  );
}

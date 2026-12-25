import { useState } from 'react';
import Icon from '../../components/Icon';
import { IngredientText } from '../../components/IngredientList';
import Sheet from '../../components/Sheet';
import { isBuyable } from '../../lib/shopping';

/** הכול מסומן מראש, חוץ ממה שכבר הוציאה על השיש. אמא מורידה את מה שעוד יש בבית */
export default function AddToShopping({ lines, ready, onAdd, onClose }: { lines: string[]; /** המקומות ב-lines של מה שכבר הוצא */ ready: ReadonlySet<number>; onAdd: (lines: string[]) => void; onClose: () => void }) {
  const items = lines.flatMap((line, at) => (isBuyable(line) ? [{ line, at }] : []));
  const [skipped, setSkipped] = useState(ready);
  const toggle = (i: number) =>
    setSkipped((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  const picked = items.filter(({ at }) => !skipped.has(at)).map(({ line }) => line);
  return (
    <Sheet
      title="מה צריך לקנות?"
      onClose={onClose}
      tall
      foot={
        <button className="btn btn-primary btn-xl" disabled={picked.length === 0} onClick={() => onAdd(picked)}>
          <Icon name="cart" /> להוסיף לרשימה ({picked.length})
        </button>
      }
    >
      <p className="hint">יש משהו בבית? לחיצה עליו מורידה אותו.</p>
      <ul className="ingredients buy">
        {items.map(({ line, at }) => (
          <li key={at}>
            <label className="ing">
              <input type="checkbox" checked={!skipped.has(at)} onChange={() => toggle(at)} />
              <span className="ing-check" aria-hidden="true" />
              <span className="ing-text">
                <IngredientText line={line} />
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

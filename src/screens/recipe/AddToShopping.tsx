import { useState } from 'react';
import Icon from '../../components/Icon';
import { IngredientText } from '../../components/IngredientList';
import Sheet from '../../components/Sheet';
import { isHeaderLine } from '../../lib/scale';

/** הכול מסומן מראש, ואמא מורידה את מה שכבר יש בבית */
export default function AddToShopping({ lines, onAdd, onClose }: { lines: string[]; onAdd: (lines: string[]) => void; onClose: () => void }) {
  const items = lines.filter((l) => l.trim() && !isHeaderLine(l));
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set());
  const toggle = (i: number) =>
    setSkipped((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  const picked = items.filter((_, i) => !skipped.has(i));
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
        {items.map((line, i) => (
          <li key={i}>
            <label className="ing">
              <input type="checkbox" checked={!skipped.has(i)} onChange={() => toggle(i)} />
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

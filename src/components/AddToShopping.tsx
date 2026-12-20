import { useState } from 'react';
import { isHeaderLine } from '../lib/scale';

/** בוחרים מה צריך לקנות (מורידים את מה שכבר יש בבית) ומוסיפים לרשימה */
export default function AddToShopping({ lines, servings, onAdd, onClose }: { lines: string[]; servings: number; onAdd: (lines: string[]) => void; onClose: () => void }) {
  const items = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.trim() && !isHeaderLine(l));
  const [picked, setPicked] = useState<Set<number>>(() => new Set(items.map((x) => x.i)));
  const toggle = (i: number) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="bottom-sheet tall" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="הוספה לרשימת הקניות">
        <h2>🛒 מה צריך לקנות?</h2>
        <p className="hint">הכמויות לפי {servings} מנות. מורידים את הסימון ממה שכבר יש בבית.</p>
        <ul className="ingredients">
          {items.map(({ l, i }) => (
            <li key={i}>
              <label className={`ing ${picked.has(i) ? '' : 'skip'}`}>
                <input type="checkbox" checked={picked.has(i)} onChange={() => toggle(i)} />
                <span className="check pick" aria-hidden="true" />
                <span className="ing-text">{l}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="sheet-actions sticky">
          <button className="btn btn-primary" disabled={picked.size === 0} onClick={() => onAdd(items.filter((x) => picked.has(x.i)).map((x) => x.l))}>
            הוספה לרשימה ({picked.size})
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            ביטול
          </button>
        </div>
      </div>
    </div>
  );
}

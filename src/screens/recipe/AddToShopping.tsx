import { useState } from 'react';
import Icon from '../../components/Icon';
import { IngredientText } from '../../components/IngredientList';
import Sheet from '../../components/Sheet';
import { isPantryBasic } from '../../lib/pantry';
import { isBuyable } from '../../lib/shopping';

interface Props {
  lines: string[];
  /** המקומות ב-lines של מה שכבר הוציאה על השיש */
  ready: ReadonlySet<number>;
  /** השורה כבר ברשימה, מהפעם הקודמת שהמתכון הזה נוסף */
  isListed: (line: string) => boolean;
  onAdd: (lines: string[]) => void;
  onClose: () => void;
}

/** מסומן מה שכנראה צריך לקנות. מלח, קמח ומה שכבר ברשימה מופיעים בנפרד, ובלי סימון */
export default function AddToShopping({ lines, ready, isListed, onAdd, onClose }: Props) {
  // נקבע בפתיחה: אחרת ההוספה עצמה הייתה מזיזה שורות בזמן שהחלון נסגר
  const [groups] = useState(() => {
    const items = lines.flatMap((line, at) => (isBuyable(line) ? [{ line, at }] : []));
    const listed = items.filter(({ line }) => isListed(line));
    const usual = items.filter((i) => !listed.includes(i) && isPantryBasic(i.line));
    return [
      { title: '', items: items.filter((i) => !listed.includes(i) && !usual.includes(i)), on: true },
      { title: 'כבר ברשימת הקניות', items: listed, on: false },
      { title: 'בדרך כלל יש בבית', items: usual, on: false },
    ].filter((g) => g.items.length > 0);
  });
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set(groups.flatMap((g) => (g.on ? g.items.map((i) => i.at) : [])).filter((at) => !ready.has(at))));
  const toggle = (at: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(at)) next.add(at);
      return next;
    });
  return (
    <Sheet
      title="מה צריך לקנות?"
      onClose={onClose}
      tall
      foot={
        <button className="btn btn-primary btn-xl" disabled={picked.size === 0} onClick={() => onAdd(lines.filter((_, at) => picked.has(at)))}>
          <Icon name="cart" /> להוסיף לרשימה{picked.size > 0 && ` (${picked.size})`}
        </button>
      }
    >
      <p className="hint">לחיצה על שורה מוסיפה או מורידה אותה.</p>
      {groups.map(({ title, items }) => (
        <section key={title}>
          {title && <h3 className="buy-group">{title}</h3>}
          <ul className="ingredients buy">
            {items.map(({ line, at }) => (
              <li key={at}>
                <label className="ing">
                  <input type="checkbox" checked={picked.has(at)} onChange={() => toggle(at)} />
                  <span className="ing-check" aria-hidden="true" />
                  <span className="ing-text">
                    <IngredientText line={line} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}

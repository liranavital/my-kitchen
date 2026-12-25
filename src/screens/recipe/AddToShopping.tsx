import { useState } from 'react';
import Icon from '../../components/Icon';
import { IngredientText } from '../../components/IngredientList';
import Sheet from '../../components/Sheet';
import { isPantryBasic } from '../../lib/pantry';
import { isBuyable } from '../../lib/shopping';

interface Props {
  /** לכמה הכמויות: "ל-9 מנות". הכפתור "לקניות" נמצא מעל בחירת המנות, וקל לשכוח לבחור קודם */
  amount: string;
  lines: string[];
  /** המקומות ב-lines של מה שכבר הוציאה על השיש */
  ready: ReadonlySet<number>;
  /** השורה כבר ברשימה, מהפעם הקודמת שהמתכון הזה נוסף */
  isListed: (line: string) => boolean;
  /** השורה ברשימה בכמות אחרת, כי מספר המנות השתנה מאז */
  isChanged: (line: string) => boolean;
  onAdd: (lines: string[]) => void;
  onClose: () => void;
}

/** מסומן מה שכנראה צריך לקנות, ומה שהכמות שלו השתנתה. מלח, קמח ומה שכבר ברשימה מופיעים בנפרד, ובלי סימון */
export default function AddToShopping({ amount, lines, ready, isListed, isChanged, onAdd, onClose }: Props) {
  // נקבע בפתיחה: אחרת ההוספה עצמה הייתה מזיזה שורות בזמן שהחלון נסגר
  const [groups] = useState(() => {
    const items = lines.flatMap((line, at) => (isBuyable(line) ? [{ line, at }] : []));
    const kindOf = (line: string) => (isChanged(line) ? 'changed' : isListed(line) ? 'listed' : isPantryBasic(line) ? 'usual' : 'new');
    const group = (kind: ReturnType<typeof kindOf>, title: string, on: boolean) => ({ kind, title, on, items: items.filter(({ line }) => kindOf(line) === kind) });
    return [
      group('changed', 'ברשימה רשומה כמות אחרת. נעדכן אותה', true),
      group('new', '', true),
      group('listed', 'כבר ברשימת הקניות', false),
      group('usual', 'בדרך כלל יש בבית', false),
    ].filter((g) => g.items.length > 0);
  });
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set(groups.flatMap((g) => (g.on ? g.items.map((i) => i.at) : [])).filter((at) => !ready.has(at))));
  const updating = groups.some((g) => g.kind === 'changed' && g.items.some((i) => picked.has(i.at)));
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
          <Icon name="cart" /> {updating ? 'לעדכן את הרשימה' : 'להוסיף לרשימה'}
          {picked.size > 0 && ` (${picked.size})`}
        </button>
      }
    >
      <p className="buy-for">{amount}</p>
      <p className="hint">לוחצים על מה שלא צריך, והסימון יוצא.</p>
      {groups.map(({ kind, title, items }) => (
        <section key={kind}>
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

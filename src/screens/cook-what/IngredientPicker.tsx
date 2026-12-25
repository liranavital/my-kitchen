import { useMemo, useState } from 'react';
import Sheet from '../../components/Sheet';
import SearchBox from '../../components/SearchBox';
import type { HomeItem } from '../../lib/basics';
import { textMatches } from '../../lib/search';
import { AISLES, aisleOf } from '../../lib/shopping';

interface Props {
  items: HomeItem[];
  marked: HomeItem[];
  onToggle: (item: HomeItem) => void;
}

/** כל המצרכים שמופיעים בספר, לפי מחלקות, עם חיפוש */
export default function IngredientPicker({ items, marked, onToggle, found, onClose }: Props & { found: number; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const shown = items.filter((i) => (query.trim() || !i.idea || marked.includes(i)) && textMatches(i.label, query));
    return AISLES.map((a) => ({ ...a, items: shown.filter((i) => aisleOf(i.label) === a.id) })).filter((g) => g.items.length);
  }, [items, marked, query]);
  return (
    <Sheet
      title="מה יש בבית?"
      tall
      onClose={onClose}
      foot={
        <button className="btn btn-primary btn-xl" onClick={onClose}>
          {found === 0 ? 'סיימתי לסמן' : found === 1 ? 'להראות מתכון אחד' : `להראות ${found} מתכונים`}
        </button>
      }
    >
      <SearchBox value={query} onChange={setQuery} placeholder="איזה מצרך?" />
      {groups.map((g) => (
        <section key={g.id}>
          <h3 className="picker-title">{g.label}</h3>
          <IngredientChips items={g.items} marked={marked} onToggle={onToggle} />
        </section>
      ))}
      {groups.length === 0 && <p className="empty">עוד אין לי מתכון עם המצרך הזה.</p>}
    </Sheet>
  );
}

export function IngredientChips({ items, marked, onToggle }: Props) {
  return (
    <div className="chips">
      {items.map((i) => (
        <button key={i.key} className="chip" aria-pressed={marked.includes(i)} onClick={() => onToggle(i)}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

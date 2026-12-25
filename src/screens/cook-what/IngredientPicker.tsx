import { useMemo, useState } from 'react';
import Sheet from '../../components/Sheet';
import SearchBox from '../../components/SearchBox';
import { spokenLabel, type PantryItem } from '../../lib/pantry';
import { normalize } from '../../lib/search';
import { AISLES, aisleOf } from '../../lib/shopping';

/** כל המצרכים שמופיעים בספר, לפי מחלקות, עם חיפוש */
export default function IngredientPicker({ all, have, onToggle, found, onClose }: { all: PantryItem[]; have: string[]; onToggle: (key: string) => void; found: number; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = normalize(query);
    const shown = all.filter((i) => !q || normalize(spokenLabel(i.label)).includes(q) || normalize(i.label).includes(q));
    return AISLES.map((a) => ({ ...a, items: shown.filter((i) => aisleOf(i.label) === a.id) })).filter((g) => g.items.length);
  }, [all, query]);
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
          <IngredientChips items={g.items} have={have} onToggle={onToggle} />
        </section>
      ))}
      {groups.length === 0 && <p className="empty">אין מצרך כזה במתכונים שבספר.</p>}
    </Sheet>
  );
}

export function IngredientChips({ items, have, onToggle }: { items: PantryItem[]; have: string[]; onToggle: (key: string) => void }) {
  return (
    <div className="chips">
      {items.map((i) => (
        <button key={i.key} className="chip" aria-pressed={have.includes(i.key)} onClick={() => onToggle(i.key)}>
          {spokenLabel(i.label)}
        </button>
      ))}
    </div>
  );
}

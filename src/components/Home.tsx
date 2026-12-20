import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type CategoryId, type Recipe } from '../types';
import { searchRecipes } from '../lib/search';
import { navigate } from '../hooks/useHashRoute';
import RecipeCard, { RecipeImage } from './RecipeCard';
import Logo from './Logo';

type Filter = CategoryId | 'all' | 'favorites';

function greeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'בוקר טוב, אמא ☀️';
  if (h >= 12 && h < 17) return 'צהריים טובים, אמא 🌿';
  if (h >= 17 && h < 22) return 'ערב טוב, אמא 🌙';
  return 'לילה טוב, אמא ✨';
}

function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : initial;
  });
  useEffect(() => sessionStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}

export default function Home({
  recipes,
  onToggleFavorite,
  shoppingCount,
}: {
  recipes: Recipe[];
  onToggleFavorite: (r: Recipe) => void;
  shoppingCount: number;
}) {
  const [query, setQuery] = useSessionState('mk:query', '');
  const [filter, setFilter] = useSessionState<Filter>('mk:filter', 'all');

  const results = useMemo(
    () =>
      searchRecipes(recipes, {
        query,
        category: filter === 'all' || filter === 'favorites' ? 'all' : filter,
        favoritesOnly: filter === 'favorites',
      }),
    [recipes, query, filter],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: recipes.length, favorites: recipes.filter((r) => r.favorite).length };
    for (const r of recipes) c[r.category] = (c[r.category] ?? 0) + 1;
    return c;
  }, [recipes]);

  const recent = useMemo(
    () =>
      recipes
        .filter((r) => r.lastCooked)
        .sort((a, b) => (b.lastCooked ?? 0) - (a.lastCooked ?? 0))
        .slice(0, 6),
    [recipes],
  );
  const showRecent = !query && filter === 'all' && recent.length > 0;

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: '📖 הכל' },
    { id: 'favorites', label: '❤️ מועדפים' },
    ...CATEGORIES.map((c) => ({ id: c.id as Filter, label: `${c.emoji} ${c.label}` })),
  ];

  return (
    <div className="home">
      <header className="home-header">
        <div className="brand">
          <Logo size={46} />
          <div>
            <h1 className="brand-title">המטבח של אמא</h1>
            <p className="brand-sub">{greeting()}</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="icon-btn badge-wrap" onClick={() => navigate('/shopping')} aria-label={`רשימת קניות (${shoppingCount})`}>
            🛒
            {shoppingCount > 0 && <span className="badge">{shoppingCount}</span>}
          </button>
          <button className="icon-btn" onClick={() => navigate('/book')} aria-label="הספר שלי – גיבוי והגדרות">
            ⚙️
          </button>
        </div>
      </header>

      <div className="search">
        <span className="search-icon" aria-hidden="true">
          🔍
        </span>
        <input
          type="search"
          inputMode="search"
          placeholder="מה מבשלים היום? שם מתכון או מצרך…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="חיפוש מתכון או מצרך"
        />
        {query && (
          <button className="search-clear" onClick={() => setQuery('')} aria-label="ניקוי החיפוש">
            ✕
          </button>
        )}
      </div>

      <nav className="filters" aria-label="קטגוריות">
        {filters.map((f) => (
          <button
            key={f.id}
            className={`filter-chip ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
          >
            {f.label}
            <span className="count">{counts[f.id] ?? 0}</span>
          </button>
        ))}
      </nav>

      {showRecent && (
        <section className="recent" aria-label="בישלת לאחרונה">
          <h2>👩‍🍳 בישלת לאחרונה</h2>
          <div className="recent-row">
            {recent.map((r) => (
              <button key={r.id} className="recent-item" onClick={() => navigate(`/recipe/${encodeURIComponent(r.id)}`)}>
                <RecipeImage recipe={r} />
                <span>{r.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {results.length > 0 ? (
        <section className="grid" aria-label="מתכונים">
          {results.map((r) => (
            <RecipeCard key={r.id} recipe={r} onToggleFavorite={() => onToggleFavorite(r)} />
          ))}
        </section>
      ) : (
        <div className="empty">
          <div className="empty-emoji">{filter === 'favorites' && !query ? '🤍' : '🥄'}</div>
          {query ? (
            <>
              <p>
                לא מצאתי מתכון עם "<strong>{query}</strong>"
              </p>
              <button className="btn btn-ghost" onClick={() => setQuery('')}>
                ניקוי החיפוש
              </button>
            </>
          ) : filter === 'favorites' ? (
            <p>עוד אין מועדפים. לוחצים על הלב במתכון שהכי אוהבים.</p>
          ) : (
            <p>עוד אין כאן מתכונים. זה הזמן להוסיף את הראשון!</p>
          )}
        </div>
      )}

      <button className="fab" onClick={() => navigate('/new')}>
        <span aria-hidden="true">＋</span> מתכון חדש
      </button>
    </div>
  );
}

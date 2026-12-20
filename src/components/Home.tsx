import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type CategoryId, type Recipe } from '../types';
import { recipesForOccasion, searchRecipes } from '../lib/search';
import { featuredOccasion, hebrewDateLabel, occasionHeadline } from '../lib/hebcal';
import { pickSurprise } from '../lib/surprise';
import { formatMinutes } from '../lib/timers';
import { navigate } from '../hooks/useHashRoute';
import RecipeCard, { RecipeImage } from './RecipeCard';
import PageHeader from './PageHeader';
import Sheet from './Sheet';
import Icon from './Icon';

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

const openRecipe = (r: Recipe) => navigate(`/recipe/${encodeURIComponent(r.id)}`);

/** שורת כרטיסים קטנים שגוללים לצד */
function MiniRow({ recipes }: { recipes: Recipe[] }) {
  return (
    <div className="mini-row">
      {recipes.map((r) => (
        <button key={r.id} className="mini-card" onClick={() => openRecipe(r)}>
          <RecipeImage recipe={r} />
          <span>{r.title}</span>
        </button>
      ))}
    </div>
  );
}

export default function Home({ recipes, onToggleFavorite }: { recipes: Recipe[]; onToggleFavorite: (r: Recipe) => void }) {
  const [query, setQuery] = useSessionState('mk:query', '');
  const [filter, setFilter] = useSessionState<Filter>('mk:filter', 'all');
  const [surprise, setSurprise] = useState<Recipe | null>(null);
  const [spinning, setSpinning] = useState(false);
  const today = useMemo(() => new Date(), []);
  const moment = useMemo(() => featuredOccasion(today), [today]);
  const occasionRecipes = useMemo(() => (moment ? recipesForOccasion(recipes, moment.occasion.id) : []), [moment, recipes]);

  const results = useMemo(
    () =>
      searchRecipes(recipes, {
        query,
        category: filter === 'all' || filter === 'favorites' ? 'all' : filter,
        favoritesOnly: filter === 'favorites',
      }),
    [recipes, query, filter],
  );
  const favorites = useMemo(() => recipes.filter((r) => r.favorite), [recipes]);
  const recent = useMemo(
    () =>
      recipes
        .filter((r) => r.lastCooked)
        .sort((a, b) => (b.lastCooked ?? 0) - (a.lastCooked ?? 0))
        .slice(0, 8),
    [recipes],
  );
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: recipes.length, favorites: favorites.length };
    for (const r of recipes) c[r.category] = (c[r.category] ?? 0) + 1;
    return c;
  }, [recipes, favorites]);

  const browsing = !query && filter === 'all';
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'הכל' },
    { id: 'favorites', label: '❤️ מועדפים' },
    ...CATEGORIES.map((c) => ({ id: c.id as Filter, label: `${c.emoji} ${c.label}` })),
  ];

  const spin = () => {
    // הגרלה קצרה עם "ערבוב" – רגע של כיף לפני התוצאה
    setSpinning(true);
    let n = 0;
    let last: Recipe | null = surprise;
    const tick = () => {
      last = pickSurprise(recipes, Math.random, Date.now(), last?.id);
      setSurprise(last);
      if (++n < 7) window.setTimeout(tick, 70 + n * 25);
      else setSpinning(false);
    };
    tick();
  };

  return (
    <div className="home page">
      <PageHeader
        title="המטבח של אמא"
        eyebrow={
          <>
            {greeting()} <span className="dot-sep">·</span> {hebrewDateLabel(today)}
          </>
        }
        actions={
          <button className="nav-btn" onClick={() => navigate('/new')} aria-label="מתכון חדש">
            <Icon name="plus" size={24} />
          </button>
        }
      />

      <div className="search">
        <Icon name="search" size={20} className="search-icon" />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="מתכון, מצרך או חג"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="חיפוש מתכון, מצרך או חג"
        />
        {query && (
          <button className="search-clear" onClick={() => setQuery('')} aria-label="ניקוי החיפוש">
            <Icon name="close" size={16} />
          </button>
        )}
      </div>

      {browsing && (
        <>
          {moment && (
            <section className="today-card" aria-label="להיום">
              <div className="today-head">
                <span className="today-emoji" aria-hidden="true">
                  {moment.occasion.emoji}
                </span>
                <div>
                  <h2>{occasionHeadline(moment)}</h2>
                  <p>{occasionRecipes.length === 1
                      ? `מתכון אחד מהספר שמתאים ל${moment.occasion.label}`
                      : occasionRecipes.length
                        ? `${occasionRecipes.length} מתכונים מהספר שמתאימים ל${moment.occasion.label}`
                        : `עוד אין בספר מתכונים ל${moment.occasion.label}`}</p>
                </div>
              </div>
              {occasionRecipes.length > 0 ? (
                <MiniRow recipes={occasionRecipes} />
              ) : (
                <button className="btn btn-light btn-sm" onClick={() => navigate('/new')}>
                  ＋ להוסיף מתכון ל{moment.occasion.label}
                </button>
              )}
            </section>
          )}

          {recipes.length > 1 && (
            <button className="surprise-cta" onClick={spin}>
              <span className="surprise-icon">
                <Icon name="dice" size={26} />
              </span>
              <span>
                <strong>מה מבשלים היום?</strong>
                <small>לא בטוחה? תני לי להציע משהו</small>
              </span>
              <span className="chev" aria-hidden="true">
                ‹
              </span>
            </button>
          )}

          {favorites.length > 0 && (
            <section className="shelf">
              <div className="shelf-head">
                <h2>האהובים ❤️</h2>
                <button className="link-btn" onClick={() => setFilter('favorites')}>
                  הכל
                </button>
              </div>
              <div className="carousel">
                {favorites.map((r) => (
                  <RecipeCard key={r.id} recipe={r} size="wide" onToggleFavorite={() => onToggleFavorite(r)} />
                ))}
              </div>
            </section>
          )}

          {recent.length > 0 && (
            <section className="shelf">
              <div className="shelf-head">
                <h2>בישלת לאחרונה</h2>
              </div>
              <MiniRow recipes={recent} />
            </section>
          )}
        </>
      )}

      <section className="shelf">
        {browsing && (
          <div className="shelf-head">
            <h2>כל המתכונים</h2>
          </div>
        )}
        <nav className="filters" aria-label="קטגוריות">
          {filters.map((f) => (
            <button key={f.id} className={`filter-chip ${filter === f.id ? 'active' : ''}`} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}>
              {f.label}
              <span className="count">{counts[f.id] ?? 0}</span>
            </button>
          ))}
        </nav>

        {results.length > 0 ? (
          <div className="grid">
            {results.map((r) => (
              <RecipeCard key={r.id} recipe={r} onToggleFavorite={() => onToggleFavorite(r)} />
            ))}
          </div>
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
              <>
                <p>עוד אין כאן מתכונים. זה הזמן להוסיף את הראשון!</p>
                <button className="btn btn-primary" onClick={() => navigate('/new')}>
                  ＋ מתכון חדש
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {surprise && (
        <Sheet onClose={() => setSurprise(null)} label="הצעה למה לבשל">
          <div className={`surprise-result ${spinning ? 'spinning' : ''}`}>
            <RecipeImage recipe={surprise} className="surprise-img" />
            <p className="eyebrow">{spinning ? 'מערבבת…' : 'מה דעתך על…'}</p>
            <h2>{surprise.title}</h2>
            {!spinning && (
              <p className="hint center">
                {[CATEGORIES.find((c) => c.id === surprise.category)?.label, formatMinutes(surprise.prepMinutes + surprise.cookMinutes)].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          <div className="sheet-actions">
            <button className="btn btn-primary" disabled={spinning} onClick={() => openRecipe(surprise)}>
              יאללה, את זה! 👩‍🍳
            </button>
            <button className="btn btn-ghost" disabled={spinning} onClick={spin}>
              🎲 עוד אחד
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

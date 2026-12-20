import { useEffect, useMemo, useRef, useState } from 'react';
import { useNow } from '../hooks/useNow';
import { CATEGORIES, type CategoryId, type Recipe } from '../types';
import { recipesForOccasion, searchRecipes } from '../lib/search';
import { featuredOccasion, isQuietDay, occasionHeadline } from '../lib/hebcal';
import { recipeOfTheDay } from '../lib/recipeOfDay';
import { categoryOf } from '../types';
import SkyHero, { skySlot } from './SkyHero';
import { shabbatOver } from '../lib/sky';
import { contextLine } from '../data/dailyLines';
import { pickSurprise } from '../lib/surprise';
import { formatMinutes } from '../lib/timers';
import { navigate } from '../hooks/useHashRoute';
import RecipeCard, { RecipeImage, openRecipe } from './RecipeCard';
import PageHeader from './PageHeader';
import Sheet from './Sheet';
import Icon from './Icon';

type Filter = CategoryId | 'all' | 'favorites';

function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : initial;
  });
  useEffect(() => sessionStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}

const openFrom = (r: Recipe, el?: Element | null) => openRecipe(r, el);

/** שורת כרטיסים קטנים שגוללים לצד */
function MiniRow({ recipes }: { recipes: Recipe[] }) {
  return (
    <div className="mini-row">
      {recipes.map((r) => (
        <button key={r.id} className="mini-card" onClick={(e) => openFrom(r, e.currentTarget)}>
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
  const now = useNow();
  // מתעדכן רק כשמתחלף היום או חלק היום (בוקר/צהריים/ערב/לילה) – לא כל דקה
  const dayKey = `${now.toDateString()}-${skySlot(now)}-${now.getHours() >= 16}-${shabbatOver(now)}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => now, [dayKey]);
  const moment = useMemo(() => featuredOccasion(today), [today]);
  const occasionRecipes = useMemo(() => (moment ? recipesForOccasion(recipes, moment.occasion.id) : []), [moment, recipes]);
  const ofTheDay = useMemo(() => recipeOfTheDay(recipes, today), [recipes, today]);
  // סיבה אמיתית ולא סתם "מומלץ"
  const dayReason = useMemo(() => {
    if (!ofTheDay) return '';
    if (moment && occasionRecipes.some((r) => r.id === ofTheDay.id)) return `${moment.occasion.emoji} מתאים ל${moment.occasion.label}`;
    if (ofTheDay.favorite) return '❤️ מהאהובים שלך';
    if (!ofTheDay.lastCooked) return '✨ עוד לא בישלת אותו מהספר';
    const days = Math.floor((today.getTime() - ofTheDay.lastCooked) / 86_400_000);
    return days >= 14 ? '🕰️ לא בישלת אותו כבר זמן מה' : '';
  }, [ofTheDay, moment, occasionRecipes, today]);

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
    { id: 'favorites', label: '❤️ אהובים' },
    ...CATEGORIES.map((c) => ({ id: c.id as Filter, label: `${c.emoji} ${c.label}` })),
  ];

  // טיימרים של ה"ערבוב" – מבטלים כשסוגרים את הגיליון או עוזבים את המסך
  const spinTimers = useRef<number[]>([]);
  const stopSpin = () => {
    spinTimers.current.forEach((t) => window.clearTimeout(t));
    spinTimers.current = [];
    setSpinning(false);
  };
  useEffect(() => stopSpin, []);
  useEffect(() => {
    // כניסת הכרטיסים מונפשת רק בפעם הראשונה בסשן
    const t = window.setTimeout(() => document.documentElement.classList.add('entered'), 1500);
    return () => window.clearTimeout(t);
  }, []);

  const spin = () => {
    // הגרלה קצרה עם "ערבוב" – רגע של כיף לפני התוצאה. התוצאה תמיד שונה ממה שהוצג קודם.
    stopSpin();
    setSpinning(true);
    const shownBefore = surprise?.id ?? ofTheDay?.id;
    let n = 0;
    let last: Recipe | null = surprise;
    const tick = () => {
      const final = n >= 6;
      let pick = pickSurprise(recipes, Math.random, Date.now(), last?.id);
      for (let tries = 0; final && recipes.length > 1 && pick?.id === shownBefore && tries < 20; tries++) {
        pick = pickSurprise(recipes, Math.random, Date.now(), shownBefore);
      }
      last = pick;
      setSurprise(pick);
      if (!final) {
        n++;
        spinTimers.current.push(window.setTimeout(tick, 70 + n * 25));
      } else setSpinning(false);
    };
    tick();
  };

  return (
    <div className="home page">
      <PageHeader
        title="המטבח של אמא"
        hero={<SkyHero now={today} line={isQuietDay(today) ? '' : contextLine(today, recipes)} />}
        actions={
          <button className="nav-btn glass-btn add-btn" onClick={() => navigate('/new')} aria-label="מתכון חדש">
            <Icon name="plus" size={22} />
            <span>מתכון</span>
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
                <button className="btn btn-light btn-sm" onClick={() => navigate(`/new/${moment.occasion.id}`)}>
                  ＋ להוסיף מתכון ל{moment.occasion.label}
                </button>
              )}
            </section>
          )}

          {ofTheDay && (
            <section className="day-card" aria-label="המתכון של היום">
              <button className="day-art" onClick={(e) => openFrom(ofTheDay, e.currentTarget)} aria-label={ofTheDay.title} tabIndex={-1}>
                <RecipeImage recipe={ofTheDay} className="day-img" />
              </button>
              <div className="day-body">
                <p className="day-kicker">המתכון של היום</p>
                <h2>{ofTheDay.title}</h2>
                <p className="day-meta">
                  {[categoryOf(ofTheDay.category).label, formatMinutes((ofTheDay.prepMinutes || 0) + (ofTheDay.cookMinutes || 0))].filter(Boolean).join(' · ')}
                </p>
                {dayReason && <p className="day-reason">{dayReason}</p>}
                <div className="day-actions">
                  <button className="btn btn-primary" onClick={(e) => openFrom(ofTheDay, e.currentTarget.closest('.day-card'))}>
                    לבשל היום
                  </button>
                  {recipes.length > 1 && (
                    <button className="btn btn-ghost day-other" onClick={spin} aria-label="הצעה אחרת – הגרלה">
                      <Icon name="dice" size={20} /> משהו אחר
                    </button>
                  )}
                </div>
              </div>
            </section>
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
              <p>עוד אין אהובים. לוחצים על הלב במתכון שהכי אוהבים.</p>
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
        <Sheet
          onClose={() => {
            stopSpin();
            setSurprise(null);
          }}
          label="הצעה למה לבשל"
        >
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
            <button className="btn btn-primary" disabled={spinning} onClick={() => openFrom(surprise)}>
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

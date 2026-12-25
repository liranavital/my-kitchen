import { useMemo } from 'react';
import { CATEGORIES, type Recipe } from '../../types';
import Icon from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { openRecipe, RecipeGrid } from '../../components/RecipeCard';
import RecipeImage from '../../components/RecipeImage';
import SearchBox from '../../components/SearchBox';
import { contextLine, lineOfTheDay } from '../../data/dailyLines';
import { PROFILE } from '../../data/profile';
import { navigate } from '../../hooks/useHashRoute';
import { useNow } from '../../hooks/useNow';
import { useSessionState } from '../../hooks/useSessionState';
import { categoryArt } from '../../lib/art';
import { getCookProgress } from '../../lib/cookProgress';
import { hebrewDateLabel, isQuietDay } from '../../lib/hebcal';
import { suggestForToday } from '../../lib/recommend';
import { searchRecipes } from '../../lib/search';
import { greetingFor, hanukkahCandlesTonight, skySlot } from '../../lib/sky';
import KitchenWindow from './KitchenWindow';
import './home.css';

export default function Home({ recipes, onToggleFavorite }: { recipes: Recipe[]; onToggleFavorite: (r: Recipe) => void }) {
  const [query, setQuery] = useSessionState('mk:query', '');
  const searching = query.trim() !== '';
  const results = useMemo(() => searchRecipes(recipes, { query }), [recipes, query]);

  const now = useNow();
  // מתעדכן רק כשמתחלף היום או חלק היום, לא כל דקה
  const dayKey = `${now.toDateString()}-${skySlot(now)}-${greetingFor(now)}-${hanukkahCandlesTonight(now)}`;
  const today = useMemo(() => now, [dayKey]);
  const suggestion = useMemo(() => suggestForToday(recipes, { now: today, limit: 1 })[0], [recipes, today]);
  // בישול שנקטע: האפליקציה נסגרה או שיצאנו באמצע
  const progress = getCookProgress(now.getTime());
  const cookingRecipe = recipes.find((r) => r.id === progress?.recipeId);
  const cooking = progress && cookingRecipe && { step: progress.step, recipe: cookingRecipe };
  const weekday = new Intl.DateTimeFormat('he', { weekday: 'long' }).format(today);

  return (
    <div className="page">
      <KitchenHeader
        title={
          <>
            <span className="greeting">{greetingFor(today)},</span> {PROFILE.name}
          </>
        }
        sub={`${weekday}, ${hebrewDateLabel(today)}`}
        scene={<KitchenWindow now={today} />}
      >
        <button className="settings-btn" onClick={() => navigate('/settings')}>
          <Icon name="gear" size={20} /> הגדרות
        </button>
      </KitchenHeader>

      <SearchBox value={query} onChange={setQuery} placeholder="מה מחפשים?" />

      {searching ? (
        <SearchResults query={query} results={results} onToggleFavorite={onToggleFavorite} />
      ) : (
        <>
          <nav className="tiles" aria-label="סוגי מתכונים">
            <button className="tile" onClick={() => navigate('/category/favorites')}>
              <span className="tile-art tile-fav">
                <Icon name="heart" size={38} filled />
              </span>
              אהובים
            </button>
            {CATEGORIES.map((c) => (
              <button key={c.id} className="tile" onClick={() => navigate(`/category/${c.id}`)}>
                <span className={`tile-art cat-${c.id}`}>
                  <img src={categoryArt(c.id)} alt="" />
                </span>
                {c.label}
              </button>
            ))}
          </nav>

          {cooking && (
            <button className="resume" onClick={() => navigate(`/recipe/${encodeURIComponent(cooking.recipe.id)}/cook`)}>
              <Icon name="pot" size={30} />
              <span>
                ממשיכים לבשל, שלב {cooking.step + 1}
                <strong>{cooking.recipe.title}</strong>
              </span>
              <Icon name="chevron" />
            </button>
          )}

          {suggestion && (
            <button className="today" onClick={(e) => openRecipe(suggestion.recipe, e.currentTarget)}>
              <RecipeImage recipe={suggestion.recipe} />
              <span className="today-text">
                <span className="today-kicker">הצעה להיום</span>
                <span className="today-title">{suggestion.recipe.title}</span>
                {suggestion.reason && <span className="today-reason">{suggestion.reason}</span>}
              </span>
            </button>
          )}

          <h2 className="section-title">כל המתכונים</h2>
          {recipes.length > 0 ? (
            <RecipeGrid recipes={results} onToggleFavorite={onToggleFavorite} />
          ) : (
            <div className="empty">
              <p>הספר מחכה למתכון הראשון שלך.</p>
              <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
                <Icon name="plus" /> הוספת מתכון
              </button>
            </div>
          )}

          {!isQuietDay(today) && <p className="daily-note">{contextLine(today, recipes) ?? lineOfTheDay(today)}</p>}
        </>
      )}
    </div>
  );
}

function SearchResults({ query, results, onToggleFavorite }: { query: string; results: Recipe[]; onToggleFavorite: (r: Recipe) => void }) {
  return (
    <section>
      <h2 className="section-title" role="status">
        {results.length === 0 ? 'לא מצאתי בספר' : results.length === 1 ? 'מצאתי מתכון אחד' : `מצאתי ${results.length} מתכונים`}
      </h2>
      {results.length > 0 ? (
        <RecipeGrid recipes={results} onToggleFavorite={onToggleFavorite} />
      ) : (
        <div className="empty">
          <p>
            אין בספר מתכון עם "{query.trim()}".
            <br />
            אפשר לנסות מילה אחרת, או להוסיף מתכון חדש.
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
            <Icon name="plus" /> הוספת מתכון
          </button>
        </div>
      )}
    </section>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type Recipe } from '../../types';
import type { AddToBookFn } from '../../components/AddToBook';
import Icon from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { openRecipe, RecipeGrid } from '../../components/RecipeCard';
import RecipeImage from '../../components/RecipeImage';
import SearchBox from '../../components/SearchBox';
import { contextLine, lineOfTheDay } from '../../data/dailyLines';
import { PROFILE } from '../../data/profile';
import { navigate } from '../../hooks/useHashRoute';
import { useNow, useNowPer } from '../../hooks/useNow';
import { useSessionState } from '../../hooks/useSessionState';
import { categoryArt, sceneUrl } from '../../lib/art';
import { openLayer } from '../../lib/layers';
import { isHers } from '../../lib/backup';
import { cookingNow } from '../../lib/cookProgress';
import { draftName, unfinishedRecipes, type StoredDraft } from '../../lib/drafts';
import { hebrewDateLabel, isQuietDay } from '../../lib/hebcal';
import { suggestForToday } from '../../lib/recommend';
import { searchRecipes } from '../../lib/search';
import { greetingFor, hanukkahCandlesTonight, skySlot } from '../../lib/sky';
import { timeLabel } from '../../lib/waiting';
import CopyReminder from './CopyReminder';
import KitchenWindow from './KitchenWindow';
import SearchResults from './SearchResults';
import './home.css';

interface Props {
  recipes: Recipe[];
  onToggleFavorite: (r: Recipe) => void;
  onRestore: (id: string) => Promise<void>;
  onAdd: AddToBookFn;
}

const QUERY = 'mk:query';
/** החיפוש נשאר כשנכנסים למתכון וחוזרים, ונסגר כשלוחצים על "מתכונים" */
export function forgetSearch() {
  try {
    sessionStorage.removeItem(QUERY);
  } catch {
    /* הזיכרון חסום, ואז גם אין חיפוש שנשמר */
  }
}

export default function Home({ recipes, onToggleFavorite, onRestore, onAdd }: Props) {
  const [query, setQuery] = useSessionState(QUERY, '');
  const searching = query.trim() !== '';
  // חזרה של הטלפון סוגרת קודם את החיפוש, ולא את האפליקציה. מי שנכנסה למתכון תמצא את החיפוש כשתחזור
  useEffect(() => {
    if (!searching) return;
    return openLayer((leaving) => {
      if (!leaving) setQuery('');
      return true;
    });
  }, [searching, setQuery]);
  const all = useMemo(() => searchRecipes(recipes), [recipes]);

  const now = useNow();
  // מתעדכן רק כשמתחלף היום או חלק היום, לא כל דקה
  const dayKey = `${now.toDateString()}-${skySlot(now)}-${greetingFor(now)}-${hanukkahCandlesTonight(now)}`;
  const today = useNowPer(now, dayKey);
  const suggestion = useMemo(() => suggestForToday(recipes, { now: today, limit: 1 })[0], [recipes, today]);
  // בישול שנקטע: האפליקציה נסגרה או שיצאנו באמצע
  const cooking = cookingNow(now.getTime()).flatMap(({ recipeId, step }) => {
    const recipe = recipes.find((r) => r.id === recipeId);
    return recipe ? [{ recipe, step }] : [];
  });
  // מתכון שהתחילה לכתוב, והגיע טלפון. בלי זה הבית היה נראה כאילו הכול הלך לאיבוד
  const [unfinished, setUnfinished] = useState<StoredDraft>();
  useEffect(() => void unfinishedRecipes().then(([latest]) => setUnfinished(latest)), []);
  // המתכונים שהיא הכניסה קודם. מה שהגיע עם האפליקציה אחריהם
  const shelf = useMemo(() => [...all.filter(isHers), ...all.filter((r) => !isHers(r))], [all]);
  const quiet = isQuietDay(today);
  const special = quiet ? null : contextLine(today, recipes);
  const weekday = new Intl.DateTimeFormat('he', { weekday: 'long' }).format(today);

  return (
    <div className={`page home ${searching ? 'home-searching' : ''}`}>
      {/* בזמן חיפוש התוצאות עולות למעלה, אחרת המקלדת מכסה אותן */}
      {!searching && (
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
      )}
      {!searching && special && <p className="special-day">{special}</p>}

      <SearchBox value={query} onChange={setQuery} placeholder="מה מחפשים?" />

      {searching ? (
        <SearchResults query={query} recipes={recipes} onToggleFavorite={onToggleFavorite} onRestore={onRestore} onAdd={onAdd} />
      ) : (
        <>
          <nav className="tiles" aria-label="סוגי מתכונים">
            <button className="tile" onClick={() => navigate('/category/favorites')}>
              <span className="tile-art tile-fav">
                <img src={sceneUrl('heart')} alt="" />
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

          {cooking.map(({ recipe, step }) => (
            <button key={recipe.id} className="resume" onClick={() => navigate(`/recipe/${encodeURIComponent(recipe.id)}/cook`)}>
              <Icon name="pot" size={30} />
              <span>
                ממשיכים לבשל, שלב {step + 1}
                <strong>{recipe.title}</strong>
              </span>
              <Icon name="chevron" />
            </button>
          ))}

          {unfinished && (
            <button className="resume resume-writing" onClick={() => navigate(`/new/${unfinished.id}`)}>
              <Icon name="edit" size={28} />
              <span>
                התחלת לכתוב. להמשיך?
                <strong>{draftName(unfinished)}</strong>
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
                <span className="today-reason">{suggestion.reason || timeLabel(suggestion.recipe)}</span>
              </span>
            </button>
          )}

          {/* דבר אחד בכל פעם: קודם מה שבאמצע */}
          {cooking.length === 0 && !unfinished && !quiet && <CopyReminder recipes={recipes} />}

          <h2 className="section-title">כל המתכונים</h2>
          {recipes.length > 0 ? (
            <RecipeGrid recipes={shelf} onToggleFavorite={onToggleFavorite} />
          ) : (
            <div className="empty">
              <p>הספר מחכה למתכון הראשון שלך.</p>
              <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
                <Icon name="plus" /> להוסיף מתכון
              </button>
            </div>
          )}

          {!quiet && !special && <p className="daily-note">{lineOfTheDay(today)}</p>}
        </>
      )}
    </div>
  );
}

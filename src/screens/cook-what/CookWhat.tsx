import { useEffect, useMemo, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { openRecipe } from '../../components/RecipeCard';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { useSessionState } from '../../hooks/useSessionState';
import { sceneUrl } from '../../lib/art';
import { matchPantry, pantryVocabulary, type PantryMatch } from '../../lib/pantry';
import { suggestForToday } from '../../lib/recommend';
import { pickSurprise } from '../../lib/surprise';
import { aisleOf } from '../../lib/shopping';
import IngredientPicker, { IngredientChips } from './IngredientPicker';
import RecipeRow from './RecipeRow';
import './cook-what.css';

const HAVE_KEY = 'mk:fridge';
const COMMON = 12;
const IDEAS = 3;
const MATCHES = 8;

function savedHave(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HAVE_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/** "מה לבשל?": הצעות להיום, או לפי מה שיש בבית */
export default function CookWhat({ recipes, onAddMissing }: { recipes: Recipe[]; onAddMissing: (lines: string[], title: string) => void }) {
  const [view, setView] = useSessionState<'today' | 'home'>('mk:whatView', 'today');
  const [have, setHave] = useState(savedHave);
  useEffect(() => {
    try {
      localStorage.setItem(HAVE_KEY, JSON.stringify(have));
    } catch {
      /* לא נורא: רק לא ייזכר לפעם הבאה */
    }
  }, [have]);

  return (
    <div className="page">
      <KitchenHeader title="מה לבשל?" sub="בואי נמצא משהו טעים" scene={<img src={sceneUrl('pot')} alt="" />} />
      <div className="what-switch" role="group" aria-label="איך לבחור?">
        <button aria-pressed={view === 'today'} onClick={() => setView('today')}>
          הצעות להיום
        </button>
        <button aria-pressed={view === 'home'} onClick={() => setView('home')}>
          לפי מה שיש בבית
        </button>
      </div>
      {recipes.length === 0 ? (
        <div className="empty">
          <p>הספר עוד ריק. נוסיף מתכון, ויהיה ממה לבחור.</p>
          <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
            <Icon name="plus" /> להוסיף מתכון
          </button>
        </div>
      ) : view === 'today' ? (
        <TodayIdeas recipes={recipes} have={have} />
      ) : (
        <FromHome recipes={recipes} have={have} onHave={setHave} onAddMissing={onAddMissing} />
      )}
    </div>
  );
}

function TodayIdeas({ recipes, have }: { recipes: Recipe[]; have: string[] }) {
  const [page, setPage] = useSessionState('mk:whatPage', 0);
  const all = useMemo(() => suggestForToday(recipes, { have, limit: recipes.length }), [recipes, have]);
  const pages = Math.ceil(all.length / IDEAS);
  const start = (page % pages) * IDEAS;
  const [lastSurprise, setLastSurprise] = useSessionState('mk:surprise', '');
  const surprise = () => {
    const recipe = pickSurprise(recipes, Math.random, Date.now(), lastSurprise);
    if (!recipe) return;
    setLastSurprise(recipe.id);
    openRecipe(recipe);
  };
  return (
    <>
      <ul className="rows">
        {all.slice(start, start + IDEAS).map((s) => (
          <RecipeRow key={s.recipe.id} recipe={s.recipe} note={s.reason} />
        ))}
      </ul>
      {pages > 1 && (
        <>
          <button className="btn btn-gold btn-xl what-more" onClick={() => setPage(page + 1)}>
            רעיונות אחרים
          </button>
          <button className="btn btn-block" onClick={surprise}>
            <Icon name="dice" /> להפתיע אותי
          </button>
        </>
      )}
    </>
  );
}

function FromHome({ recipes, have, onHave, onAddMissing }: { recipes: Recipe[]; have: string[]; onHave: (have: string[]) => void; onAddMissing: (lines: string[], title: string) => void }) {
  const [picking, setPicking] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const vocabulary = useMemo(() => pantryVocabulary(recipes), [recipes]);
  const known = useMemo(() => have.filter((k) => vocabulary.some((v) => v.key === k)), [have, vocabulary]);
  // הנפוצים תמיד באותו מקום, ואחריהם מה שסומן מתוך הרשימה המלאה
  const chips = useMemo(() => {
    const common = vocabulary.filter((v) => aisleOf(v.label) !== 'spices').slice(0, COMMON);
    return [...common, ...vocabulary.filter((v) => known.includes(v.key) && !common.includes(v))];
  }, [vocabulary, known]);
  const matches = useMemo(() => matchPantry(recipes, known), [recipes, known]);
  const toggle = (key: string) => onHave(have.includes(key) ? have.filter((k) => k !== key) : [...have, key]);

  return (
    <>
      <section className="panel what-have">
        <h2>מה יש לך בבית?</h2>
        <IngredientChips items={chips} have={known} onToggle={toggle} />
        <div className="what-have-more">
          <button className="btn btn-ghost btn-sm" onClick={() => setPicking(true)}>
            <Icon name="plus" size={20} /> עוד מצרכים
          </button>
          {known.length > 0 && (
            <button className="link-btn" onClick={() => onHave([])}>
              להתחיל מחדש
            </button>
          )}
        </div>
      </section>

      {known.length === 0 ? (
        <p className="empty">
          לוחצים על מה שיש, והמתכונים שמתאימים יופיעו כאן.
          <br />
          מלח, שמן ותבלינים לא צריך לסמן.
        </p>
      ) : (
        <>
          <h2 className="section-title" role="status">
            {matches[0]?.missing.length === 0 ? 'אפשר לבשל עכשיו' : 'הכי קרוב למה שיש'}
          </h2>
          <ul className="rows">
            {matches.slice(0, showAll ? undefined : MATCHES).map((m) => (
              <MatchRow key={m.recipe.id} match={m} onAddMissing={onAddMissing} />
            ))}
          </ul>
          {!showAll && matches.length > MATCHES && (
            <button className="btn btn-block" onClick={() => setShowAll(true)}>
              עוד מתכונים
            </button>
          )}
        </>
      )}
      {picking && <IngredientPicker all={vocabulary} have={known} onToggle={toggle} found={matches.length} onClose={() => setPicking(false)} />}
    </>
  );
}

function MatchRow({ match, onAddMissing }: { match: PantryMatch; onAddMissing: (lines: string[], title: string) => void }) {
  const toast = useToast();
  const { recipe, missing, missingLines } = match;
  if (!missing.length) return <RecipeRow recipe={recipe} note="יש לך הכול" good />;
  const names = missing.length <= 4 ? missing.join(', ') : `${missing.slice(0, 3).join(', ')} ועוד ${missing.length - 3}`;
  return (
    <RecipeRow recipe={recipe} note={`חסר: ${names}`}>
      <button
        className="row-action"
        onClick={() => {
          onAddMissing(missingLines, recipe.title);
          toast('מה שחסר נוסף לרשימת הקניות', { label: 'לרשימה', passing: true, onClick: () => navigate('/shopping') });
        }}
      >
        <Icon name="cart" size={22} /> להוסיף לקניות את מה שחסר
      </button>
    </RecipeRow>
  );
}

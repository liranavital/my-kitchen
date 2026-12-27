import { useMemo, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import type { AddToBookFn } from '../../components/AddToBook';
import Icon from '../../components/Icon';
import IdeaRows from '../../components/IdeaRows';
import KitchenHeader from '../../components/KitchenHeader';
import RecipeRow from '../../components/RecipeRow';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { useNow, useNowPer } from '../../hooks/useNow';
import { useRemoved } from '../../hooks/useRemoved';
import { useSessionState } from '../../hooks/useSessionState';
import type { ShoppingApi } from '../../hooks/useShoppingList';
import { sceneUrl } from '../../lib/art';
import { cookFromHome, homeItems, withIdeaItems, type HomeItem, type HomeMatch } from '../../lib/basics';
import { isQuietDay, isYomKippur } from '../../lib/hebcal';
import { isPassover, offerable } from '../../lib/passover';
import { ideasFromHome, ideasNow } from '../../lib/recipeSearch/demo';
import { suggestForToday } from '../../lib/recommend';
import { isListed } from '../../lib/shopping';
import { cookingDay, shabbatCandlesTonight } from '../../lib/sky';
import { timeLabel } from '../../lib/waiting';
import IngredientPicker, { IngredientChips } from './IngredientPicker';
import './cook-what.css';

const HAVE_KEY = 'mk:fridge';
const IDEAS = 3;
const MATCHES = 8;

/** מה שסימנה לפני כמה ימים כבר נאכל. בלי זה "יש לך את כל המצרכים" היה הופך לשקר */
const HAVE_FOR = 16 * 60 * 60 * 1000;

function savedHave(): string[] {
  try {
    const { at, keys } = JSON.parse(localStorage.getItem(HAVE_KEY) ?? '{}') as { at?: unknown; keys?: unknown };
    return typeof at === 'number' && Date.now() - at < HAVE_FOR && Array.isArray(keys) ? keys.filter((k) => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/** "מה לבשל?": הצעות להיום, או לפי מה שיש בבית */
export default function CookWhat({ recipes, shopping, onAdd }: { recipes: Recipe[]; shopping: ShoppingApi; onAdd: AddToBookFn }) {
  const [view, setView] = useSessionState<'today' | 'home'>('mk:whatView', 'today');
  const [have, setHave] = useState(savedHave);
  const mark = (update: (have: string[]) => string[]) => {
    const next = update(have);
    setHave(next);
    try {
      localStorage.setItem(HAVE_KEY, JSON.stringify({ at: Date.now(), keys: next }));
    } catch {
      /* לא נורא: רק לא ייזכר לפעם הבאה */
    }
  };

  const now = useNow();
  const kippur = isYomKippur(now);
  const quiet = isQuietDay(now);
  // מתחלף רק כשמתחלף היום, או כששבת וחג נכנסים ויוצאים, ולא כל דקה
  const today = useNowPer(now, [now.toDateString(), cookingDay(now).toDateString(), shabbatCandlesTonight(now), kippur, quiet].join());
  const offered = useMemo(() => offerable(recipes, today), [recipes, today]);
  const removed = useRemoved(recipes);
  const items = useMemo(() => withIdeaItems(homeItems(offered), ideasNow([...recipes, ...removed], today)), [offered, recipes, removed, today]);
  const marked = useMemo(() => items.filter((i) => i.keys.some((k) => have.includes(k))), [items, have]);
  const keys = useMemo(() => marked.flatMap((i) => i.keys), [marked]);
  const ideas = useMemo(() => ideasFromHome(keys, [...recipes, ...removed], today, { far: cookFromHome(offered, keys).matches.length === 0 }), [keys, offered, recipes, removed, today]);

  return (
    <div className="page">
      <KitchenHeader title="מה לבשל?" sub={kippur ? undefined : quiet ? 'רעיונות לארוחה פשוטה' : 'בואי נמצא משהו טעים'} scene={<img src={sceneUrl('pot')} alt="" />} />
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
      ) : view === 'today' && kippur ? (
        <section className="panel what-kippur">
          <h2>גמר חתימה טובה</h2>
          <p>היום נחים מהמטבח. כשהצום יוצא נעים להתחיל בתה ובפרוסת עוגה, ואחר כך במרק קל.</p>
        </section>
      ) : offered.length === 0 ? (
        <p className="empty">בפסח אני מציעה רק מתכונים בלי חמץ, ועוד אין כאלה בספר.</p>
      ) : (
        <>
          {view === 'today' ? (
            <TodayIdeas recipes={recipes} have={keys} today={today} />
          ) : (
            <FromHome recipes={offered} items={items} marked={marked} have={keys} onHave={mark} shopping={shopping} ideas={ideas} onAdd={onAdd} />
          )}
          {isPassover(today) && offered.length < recipes.length && <p className="hint what-passover">בפסח מופיעים כאן רק מתכונים בלי חמץ. כל השאר מחכים בספר.</p>}
        </>
      )}
    </div>
  );
}

function TodayIdeas({ recipes, have, today }: { recipes: Recipe[]; have: string[]; today: Date }) {
  const [page, setPage] = useSessionState('mk:whatPage', 0);
  const all = useMemo(() => suggestForToday(recipes, { now: today, have, limit: recipes.length }), [recipes, have, today]);
  const pages = Math.ceil(all.length / IDEAS);
  // גם בעמוד האחרון יש שלוש הצעות
  const start = Math.max(0, Math.min((page % pages) * IDEAS, all.length - IDEAS));
  return (
    <>
      <ul className="rows">
        {all.slice(start, start + IDEAS).map((s) => (
          <RecipeRow key={s.recipe.id} recipe={s.recipe} note={s.reason || timeLabel(s.recipe)} />
        ))}
      </ul>
      {pages > 1 && (
        <button className="btn btn-primary btn-xl what-more" onClick={() => setPage(page + 1)}>
          <Icon name="dice" /> רעיונות אחרים
        </button>
      )}
    </>
  );
}

interface FromHomeProps {
  recipes: Recipe[];
  items: HomeItem[];
  marked: HomeItem[];
  /** כל המפתחות של מה שסומן */
  have: string[];
  onHave: (update: (have: string[]) => string[]) => void;
  shopping: ShoppingApi;
  /** מתכונים של האפליקציה שמתאימים למה שסומן ועוד לא בספר */
  ideas: HomeMatch[];
  onAdd: AddToBookFn;
}

function FromHome({ recipes, items, marked, have, onHave, shopping, ideas, onAdd }: FromHomeProps) {
  const [picking, setPicking] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // הבסיסיים תמיד באותו מקום, ואחריהם מה שסומן מתוך הרשימה המלאה
  const chips = useMemo(() => items.filter((i) => i.first || marked.includes(i)), [items, marked]);
  const { matches, close } = useMemo(() => cookFromHome(recipes, have), [recipes, have]);
  const shown = matches.slice(0, showAll ? undefined : MATCHES);
  const groups = [
    { title: 'אפשר לבשל עכשיו', found: shown.filter((m) => m.missing.length === 0) },
    { title: close ? 'חסר רק קצת' : 'עוד קצת מצרכים, ויהיה מה לבשל', found: shown.filter((m) => m.missing.length > 0) },
  ].filter((g) => g.found.length > 0);
  const toggle = ({ key, keys }: HomeItem) => onHave((now) => (now.some((k) => keys.includes(k)) ? now.filter((k) => !keys.includes(k)) : [...now, key]));

  // בלי זה היא חוזרת לראש המסך, ולא רואה שהמתכונים מחכים למטה
  const showResults = () => {
    setPicking(false);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
  };

  return (
    <>
      <section className="panel what-have">
        <h2>מה יש לך בבית?</h2>
        <IngredientChips items={chips} marked={marked} onToggle={toggle} />
        <div className="what-have-more">
          <button className="btn btn-ghost btn-sm" onClick={() => setPicking(true)}>
            <Icon name="plus" size={20} /> עוד מצרכים
          </button>
          {marked.length > 0 && (
            <button className="link-btn" onClick={() => onHave(() => [])}>
              להתחיל מחדש
            </button>
          )}
        </div>
      </section>

      {marked.length === 0 ? (
        <div className="empty">
          <p>לוחצים על מה שיש, והמתכונים שמתאימים יופיעו כאן.</p>
          <p>מלח, שמן ותבלינים לא צריך לסמן.</p>
        </div>
      ) : (
        <>
          {groups.map(({ title, found }, i) => (
            <section key={title}>
              <div role={i === 0 ? 'status' : undefined}>
                <h2 ref={i === 0 ? heading : undefined} tabIndex={-1} className="section-title what-results">
                  {title}
                </h2>
              </div>
              {!close && <p className="what-far">אלה הכי קרובים למה שיש. אפשר לסמן עוד, או להוסיף לקניות את מה שחסר.</p>}
              <ul className="rows">
                {found.map((m) => (
                  <MatchRow key={m.recipe.id} match={m} shopping={shopping} />
                ))}
              </ul>
            </section>
          ))}
          {!showAll && matches.length > MATCHES && (
            <button className="btn btn-block what-more" onClick={() => setShowAll(true)}>
              עוד מתכונים
            </button>
          )}
          {groups.length === 0 && ideas.length === 0 && <p className="empty">עוד לא מצאתי מתכון לזה. אפשר לסמן עוד משהו שיש בבית.</p>}
          {ideas.length > 0 && (
            <section>
              <h2 ref={groups.length === 0 ? heading : undefined} tabIndex={-1} className="section-title">
                רעיונות שעוד לא בספר
              </h2>
              <IdeaRows ideas={ideas.map((m) => m.recipe)} onAdd={onAdd} note={(r) => noteOf(ideas.find((m) => m.recipe === r)!)} />
            </section>
          )}
        </>
      )}
      {picking && <IngredientPicker items={items} marked={marked} onToggle={toggle} found={matches.length} onClose={showResults} />}
    </>
  );
}

/** מה חסר, ומה כדאי לבדוק שיש */
function noteOf({ missing, check }: HomeMatch): string {
  const toCheck = check.length > 0 ? `כדאי לבדוק שיש ${check.join(', ')}` : '';
  if (!missing.length) return toCheck || 'יש לך הכול';
  const names = missing.length <= 4 ? missing.join(', ') : `${missing.slice(0, 3).join(', ')} ועוד ${missing.length - 3}`;
  return `חסר: ${names}${toCheck && `. ${toCheck}`}`;
}

function MatchRow({ match, shopping }: { match: HomeMatch; shopping: ShoppingApi }) {
  const toast = useToast();
  const { recipe, missing, missingLines, check } = match;
  if (!missing.length) return <RecipeRow recipe={recipe} note={noteOf(match)} good={!check.length} />;
  return (
    <RecipeRow recipe={recipe} note={noteOf(match)}>
      {missingLines.every((line) => isListed(shopping.items, line, recipe.title)) ? (
        <button className="row-action" onClick={() => navigate('/shopping')}>
          <Icon name="check" size={22} /> מה שחסר כבר ברשימת הקניות
        </button>
      ) : (
        <button
          className="row-action"
          onClick={() => {
            shopping.addLines(missingLines, recipe.title);
            toast('מה שחסר נוסף לרשימת הקניות', { label: 'לרשימה', passing: true, onClick: () => navigate('/shopping') });
          }}
        >
          <Icon name="cart" size={22} /> להוסיף לקניות את מה שחסר
        </button>
      )}
    </RecipeRow>
  );
}

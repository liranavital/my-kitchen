import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_CATEGORY, type Recipe, type RecipeDraft } from '../../types';
import Icon from '../../components/Icon';
import RecipeImage from '../../components/RecipeImage';
import RecipePreview from '../../components/RecipePreview';
import Sheet from '../../components/Sheet';
import { navigate } from '../../hooks/useHashRoute';
import { useSessionState } from '../../hooks/useSessionState';
import { guessCategories } from '../../lib/guessCategory';
import { demoSearch, googleUrl, pickSearch, type FoundRecipe, type RecipeSearch } from '../../lib/recipeSearch';
import { normalize } from '../../lib/search';
import Waiting from './Waiting';

const IDEAS = ['עוגה', 'מרק', 'עוף', 'סלט', 'פסטה', 'אורז'];

interface Props {
  recipes: Recipe[];
  onClose: () => void;
  onDraft: (d: RecipeDraft) => void;
  /** תוצאה מהרשת: אותה תיבה שמטפלת בקישור שהודבק */
  onLink: (url: string) => void;
}

/** חיפוש רעיון. ברשת כשהוא מופעל, ואחרת במתכונים של האפליקציה, ותמיד אומרים מאיפה הם */
export default function SearchIdeas({ recipes, onClose, onDraft, onLink }: Props) {
  const [query, setQuery] = useSessionState('mk:ideaQuery', '');
  const [asked, setAsked] = useState(query);
  const [engine, setEngine] = useState<RecipeSearch | null>(null);
  const [webFailed, setWebFailed] = useState(false);
  const [results, setResults] = useState<FoundRecipe[] | null>(null);
  const [chosen, setChosen] = useState<RecipeDraft | null>(null);

  useEffect(() => void pickSearch().then(setEngine), []);

  useEffect(() => {
    if (!engine) return;
    let alive = true;
    setResults(null);
    if (engine.kind === 'web' && !asked.trim()) return;
    engine.search(asked).then(
      (r) => alive && setResults(r),
      (err) => {
        if (!alive) return;
        // הפרט הטכני למפתח. היא רואה את המתכונים של האפליקציה והסבר קצר
        console.warn('[חיפוש ברשת]', err);
        setWebFailed(true);
        setEngine(demoSearch);
      },
    );
    return () => {
      alive = false;
    };
  }, [engine, asked]);

  const inBook = useMemo(() => new Map(recipes.map((r) => [normalize(r.title), r.id])), [recipes]);
  const ask = (q: string) => {
    setQuery(q);
    setAsked(q);
  };
  const choose = (f: FoundRecipe) => {
    const own = f.recipe && inBook.get(normalize(f.title));
    if (own) navigate(`/recipe/${encodeURIComponent(own)}`);
    else if (f.recipe) setChosen(f.recipe);
    else if (f.url) onLink(f.url);
  };

  if (chosen)
    return (
      <Sheet
        key="preview"
        title="רעיון למתכון"
        onClose={onClose}
        tall
        foot={
          <button className="btn btn-primary btn-xl" onClick={() => onDraft(chosen)}>
            להמשיך עם המתכון הזה
          </button>
        }
      >
        <button className="back-btn ideas-back" onClick={() => setChosen(null)}>
          <Icon name="back" size={22} /> לכל הרעיונות
        </button>
        <RecipePreview recipe={chosen} />
      </Sheet>
    );

  const demo = engine?.kind === 'demo';
  // בלי מילת חיפוש מציעים רק מה שעוד לא נמצא אצלה
  const shown = results?.filter((f) => asked.trim() || !inBook.has(normalize(f.title)));
  const nothing = shown?.length === 0 && asked.trim() !== '';
  return (
    <Sheet title="לחפש רעיון" onClose={onClose} tall>
      <form
        className="search-box ideas-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          ask(query);
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          // המתכונים של האפליקציה נמצאים בטלפון, ולכן אפשר לחפש תוך כדי כתיבה
          onChange={(e) => (demo ? ask(e.target.value) : setQuery(e.target.value))}
          placeholder="מה בא לך לבשל?"
          aria-label="מה בא לך לבשל?"
        />
        <button type="submit">לחפש</button>
      </form>
      <div className="chips ideas-chips">
        {IDEAS.map((idea) => (
          <button key={idea} className="chip" aria-pressed={asked === idea} onClick={() => ask(asked === idea ? '' : idea)}>
            {idea}
          </button>
        ))}
      </div>

      {webFailed && <p className="paste-tip">החיפוש באינטרנט לא עובד כרגע. בינתיים יש כאן מתכונים מהאפליקציה.</p>}

      {!shown ? (
        (!engine || asked.trim()) && <Waiting title="רגע, מחפשים" slow="זה לוקח קצת יותר מהרגיל." />
      ) : shown.length > 0 ? (
        <section>
          <h3 className="ideas-title" aria-live="polite">
            {demo ? 'מתכונים שכתובים באפליקציה' : 'מתכונים מהאינטרנט'}
          </h3>
          <ul className="ideas">
            {shown.map((f) => (
              <Idea key={f.id} found={f} inBook={!!f.recipe && inBook.has(normalize(f.title))} onChoose={() => choose(f)} />
            ))}
          </ul>
        </section>
      ) : (
        nothing && (
          <p className="ideas-none" role="status">
            {demo ? `אין באפליקציה מתכון של "${asked.trim()}". אפשר לחפש אותו בגוגל.` : `לא מצאתי מתכון של "${asked.trim()}". אפשר לנסות מילה אחרת.`}
          </p>
        )
      )}

      <div className="ideas-google">
        <a className={`btn btn-xl ${nothing ? 'btn-primary' : 'btn-ghost'}`} href={googleUrl(query.trim())} target="_blank" rel="noopener noreferrer">
          <Icon name="search" /> לחפש בגוגל
        </a>
        <p className="hint">מצאת שם מתכון? מעתיקים את הקישור שלו, חוזרים לכאן ובוחרים "יש לי קישור או הודעה".</p>
      </div>
    </Sheet>
  );
}

function Idea({ found, inBook, onChoose }: { found: FoundRecipe; inBook: boolean; onChoose: () => void }) {
  const picture = found.recipe ?? { categories: guessCategories(found.title) };
  return (
    <li className="idea">
      <button onClick={onChoose}>
        <RecipeImage recipe={{ ...picture, title: found.title, categories: picture.categories ?? [DEFAULT_CATEGORY] }} />
        <span className="idea-text">
          <span className="idea-title">{found.title}</span>
          {/* מאיפה: בתוצאות מהאפליקציה הכותרת כבר אומרת את זה */}
          {found.url && <span className="idea-site">{found.site}</span>}
          <span className="idea-sub">{inBook ? 'כבר בספר שלך' : found.summary}</span>
        </span>
      </button>
    </li>
  );
}

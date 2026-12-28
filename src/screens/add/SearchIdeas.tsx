import { useMemo, useState } from 'react';
import { DEFAULT_CATEGORY, type Recipe, type RecipeDraft } from '../../types';
import AddToBook, { type AddToBookFn } from '../../components/AddToBook';
import Icon from '../../components/Icon';
import RecipeImage from '../../components/RecipeImage';
import RecipePreview from '../../components/RecipePreview';
import Sheet from '../../components/Sheet';
import { navigate } from '../../hooks/useHashRoute';
import { useSessionState } from '../../hooks/useSessionState';
import { googleUrl, searchCollection, type FoundRecipe } from '../../lib/recipeSearch';
import { normalize } from '../../lib/search';

const IDEAS = ['עוגה', 'מרק', 'עוף', 'סלט', 'פסטה', 'אורז'];

interface Props {
  recipes: Recipe[];
  onClose: () => void;
  onAdd: AddToBookFn;
}

/** חיפוש רעיון במתכונים של האפליקציה. אומרים מאיפה הם, ומכאן גם ממשיכים לגוגל */
export default function SearchIdeas({ recipes, onClose, onAdd }: Props) {
  const [query, setQuery] = useSessionState('mk:ideaQuery', '');
  const [chosen, setChosen] = useState<RecipeDraft | null>(null);

  /** המתכונים נמצאים בטלפון, ולכן מחפשים בהם תוך כדי כתיבה */
  const found = useMemo(() => searchCollection(query), [query]);
  const inBook = useMemo(() => new Map(recipes.map((r) => [normalize(r.title), r.id])), [recipes]);
  const choose = (f: FoundRecipe) => {
    const own = inBook.get(normalize(f.title));
    if (own) navigate(`/recipe/${encodeURIComponent(own)}`);
    else setChosen(f.recipe);
  };

  if (chosen)
    return (
      <Sheet key="preview" title="רעיון למתכון" onClose={onClose} tall foot={<AddToBook recipe={chosen} onAdd={onAdd} />}>
        <button className="back-btn ideas-back" onClick={() => setChosen(null)}>
          <Icon name="back" size={22} /> לכל הרעיונות
        </button>
        <RecipePreview recipe={chosen} />
      </Sheet>
    );

  // בלי מילת חיפוש מציעים רק מה שעוד לא נמצא אצלה
  const shown = found.filter((f) => query.trim() || !inBook.has(normalize(f.title)));
  const nothing = shown.length === 0 && query.trim() !== '';
  return (
    <Sheet title="לחפש רעיון" onClose={onClose} tall>
      <form
        className="search-box ideas-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="למשל: פשטידה"
          aria-label="מה בא לך לבשל?"
        />
        <button type="submit">לחפש</button>
      </form>
      <div className="chips ideas-chips">
        {IDEAS.map((idea) => (
          <button key={idea} className="chip" aria-pressed={query === idea} onClick={() => setQuery(query === idea ? '' : idea)}>
            {idea}
          </button>
        ))}
      </div>

      {shown.length > 0 ? (
        <section>
          <h3 className="ideas-title" aria-live="polite">
            מתכונים שכתובים באפליקציה
          </h3>
          <ul className="ideas">
            {shown.map((f) => (
              <Idea key={f.id} found={f} inBook={inBook.has(normalize(f.title))} onChoose={() => choose(f)} />
            ))}
          </ul>
        </section>
      ) : (
        nothing && (
          <p className="ideas-none" role="status">
            {`אין באפליקציה מתכון של "${query.trim()}". אפשר לחפש אותו בגוגל.`}
          </p>
        )
      )}

      <div className="ideas-google">
        <a className={`btn btn-xl ${nothing ? 'btn-primary' : 'btn-ghost'}`} href={googleUrl(query.trim())} target="_blank" rel="noopener noreferrer">
          <Icon name="search" /> לחפש בגוגל
        </a>
        <p className="hint">מצאת שם מתכון? מעתיקים את הקישור שלו, חוזרים לכאן ובוחרים "שלחו לי מתכון".</p>
      </div>
    </Sheet>
  );
}

function Idea({ found, inBook, onChoose }: { found: FoundRecipe; inBook: boolean; onChoose: () => void }) {
  return (
    <li className="idea">
      <button onClick={onChoose}>
        <RecipeImage recipe={{ ...found.recipe, title: found.title, categories: found.recipe.categories ?? [DEFAULT_CATEGORY] }} />
        <span className="idea-text">
          <span className="idea-title">{found.title}</span>
          <span className="idea-sub">{inBook ? 'כבר בספר שלך' : found.summary}</span>
        </span>
      </button>
    </li>
  );
}

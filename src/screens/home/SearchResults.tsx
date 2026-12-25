import { useMemo } from 'react';
import type { Recipe } from '../../types';
import type { AddToBookFn } from '../../components/AddToBook';
import Icon from '../../components/Icon';
import IdeaRows from '../../components/IdeaRows';
import { RecipeGrid } from '../../components/RecipeCard';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { useRemoved } from '../../hooks/useRemoved';
import { ideasOutsideBook } from '../../lib/recipeSearch/demo';
import { findRecipes, searchTerms } from '../../lib/search';

interface Props {
  query: string;
  recipes: Recipe[];
  onToggleFavorite: (r: Recipe) => void;
  onRestore: (id: string) => Promise<void>;
  onAdd: AddToBookFn;
}

/**
 * מה שנמצא בספר. כשאין שם מה שחיפשה, אף פעם לא נשארים עם מסך ריק:
 * מתכון שהוציאה, רעיון מהאפליקציה, או מה שהכי קרוב למה שכתבה.
 */
export default function SearchResults({ query, recipes, onToggleFavorite, onRestore, onAdd }: Props) {
  const removed = useRemoved(recipes);
  const found = useMemo(() => findRecipes(recipes, query), [recipes, query]);
  const elsewhere = useMemo(() => {
    if (found.how === 'exact') return { back: [], ideas: [] };
    const nothingClose = found.recipes.length === 0;
    const out = findRecipes(removed, query);
    const back = out.how === 'exact' || (out.how === 'slip' && nothingClose) || (out.how === 'near' && out.fit > found.fit) ? out.recipes : [];
    return { back, ideas: back.length > 0 ? [] : ideasOutsideBook(query, [...recipes, ...removed], { typo: nothingClose, beyond: found.fit }) };
  }, [found, removed, recipes, query]);

  const grid = <RecipeGrid recipes={found.recipes} onToggleFavorite={onToggleFavorite} />;
  if (found.how === 'exact')
    return (
      <section>
        <Heading>{searchTerms(query).length === 0 ? 'כל המתכונים' : found.recipes.length === 1 ? 'מצאתי מתכון אחד' : `מצאתי ${found.recipes.length} מתכונים`}</Heading>
        {grid}
      </section>
    );

  const { back, ideas } = elsewhere;
  // ליד פשטידת קישואים אין טעם להציע גם מרק שיש בו קישוא אחד
  const close = found.how === 'near' && found.fit < 3 && back.length + ideas.length > 0 ? [] : found.recipes;
  const nothing = back.length + ideas.length + close.length === 0;
  return (
    <>
      {back.length > 0 && <Removed recipes={back} onRestore={onRestore} />}
      {ideas.length > 0 && (
        <section>
          <Heading>{ideas.length === 1 ? 'אין בספר, אבל יש לי רעיון' : 'אין בספר, אבל יש לי רעיונות'}</Heading>
          <IdeaRows ideas={ideas} onAdd={onAdd} />
        </section>
      )}
      {close.length > 0 && (
        <section>
          <Heading>{found.how === 'near' ? (close.length === 1 ? 'אין בדיוק כזה. אולי זה?' : 'אין בדיוק כזה. אולי אחד מאלה?') : found.how === 'slip' ? 'אולי התכוונת לזה?' : 'המילה הזו כתובה בתוך המתכון'}</Heading>
          {grid}
        </section>
      )}
      <div className="empty">
        {nothing && <NotFound query={query.trim()} />}
        <button className={`btn ${nothing ? 'btn-primary' : 'btn-ghost'}`} onClick={() => navigate('/add', true)}>
          <Icon name="plus" /> להוסיף מתכון
        </button>
      </div>
    </>
  );
}

const Heading = ({ children }: { children: string | string[] }) => (
  <h2 className="section-title" role="status">
    {children}
  </h2>
);

/** באמצע מילה עוד אין מה להתנצל */
function NotFound({ query }: { query: string }) {
  return (
    <p role="status">
      {query.length < 4 ? (
        'עוד לא מצאתי. אפשר להמשיך לכתוב.'
      ) : (
        <>
          לא מצאתי בספר מתכון עם "{query}".
          <br />
          אפשר לנסות מילה אחרת, או להוסיף מתכון חדש.
        </>
      )}
    </p>
  );
}

function Removed({ recipes, onRestore }: { recipes: Recipe[]; onRestore: Props['onRestore'] }) {
  const toast = useToast();
  const restore = ({ id }: Recipe) =>
    void onRestore(id).then(
      () => toast('המתכון חזר לספר'),
      () => toast('לא הצלחתי להחזיר אותו. אפשר לנסות שוב.'),
    );
  return (
    <section>
      <Heading>{recipes.length === 1 ? 'המתכון הזה יצא מהספר' : 'המתכונים האלה יצאו מהספר'}</Heading>
      <ul className="search-removed">
        {recipes.map((r) => (
          <li key={r.id} className="panel">
            <strong>{r.title}</strong>
            <button className="btn btn-primary" aria-label={`להחזיר את ${r.title}`} onClick={() => restore(r)}>
              להחזיר
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

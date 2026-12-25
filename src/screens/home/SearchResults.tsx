import { useEffect, useMemo, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import { RecipeGrid, totalMinutes } from '../../components/RecipeCard';
import RecipePreview from '../../components/RecipePreview';
import RecipeRow from '../../components/RecipeRow';
import Sheet from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { createDraft } from '../../lib/drafts';
import { draftOf, ideasOutsideBook } from '../../lib/recipeSearch/demo';
import { findRecipes, searchTerms } from '../../lib/search';
import { isStillDeleted, listDeleted, type DeletedRecipe } from '../../lib/storage';
import { formatMinutes } from '../../lib/timers';

interface Props {
  query: string;
  recipes: Recipe[];
  onToggleFavorite: (r: Recipe) => void;
  onRestore: (id: string) => Promise<void>;
}

/**
 * מה שנמצא בספר. כשאין שם מה שחיפשה, אף פעם לא נשארים עם מסך ריק:
 * מתכון שהוציאה, רעיון מהאפליקציה, או מה שהכי קרוב למה שכתבה.
 */
export default function SearchResults({ query, recipes, onToggleFavorite, onRestore }: Props) {
  const removed = useRemoved(recipes);
  const found = useMemo(() => findRecipes(recipes, query), [recipes, query]);
  const elsewhere = useMemo(() => {
    if (found.how === 'exact') return { back: [], ideas: [] };
    const nothingClose = found.recipes.length === 0;
    const out = findRecipes(removed, query);
    const back = out.how === 'exact' || (out.how === 'slip' && nothingClose) ? out.recipes : [];
    return { back, ideas: back.length > 0 ? [] : ideasOutsideBook(query, [...recipes, ...removed], { typo: nothingClose }) };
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
  const nothing = back.length + ideas.length + found.recipes.length === 0;
  return (
    <>
      {back.length > 0 && <Removed recipes={back} onRestore={onRestore} />}
      {ideas.length > 0 && <Ideas recipes={ideas} />}
      {found.recipes.length > 0 && (
        <section>
          <Heading>{found.how === 'slip' ? 'אולי התכוונת לזה?' : 'המילה הזו כתובה בתוך המתכון'}</Heading>
          {grid}
        </section>
      )}
      <div className="empty">
        {nothing && <NotFound query={query.trim()} />}
        <button className={`btn ${nothing ? 'btn-primary' : 'btn-ghost'}`} onClick={() => navigate('/add', true)}>
          <Icon name="plus" /> הוספת מתכון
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

/** מתכונים שהוציאה מהספר ועוד אפשר להחזיר */
function useRemoved(recipes: Recipe[]): Recipe[] {
  const [deleted, setDeleted] = useState<DeletedRecipe[]>([]);
  // נקרא שוב אחרי כל שינוי בספר, כי החזרה מוציאה מתכון מהרשימה
  useEffect(() => void listDeleted().then(setDeleted, () => undefined), [recipes]);
  return useMemo(() => deleted.filter((d) => isStillDeleted(d, recipes)).map((d) => d.recipe), [deleted, recipes]);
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

/** מתכונים של האפליקציה שעוד לא בספר. נגיעה אחת פותחת אותם, ומשם אפשר להמשיך לטופס */
function Ideas({ recipes }: { recipes: Recipe[] }) {
  const toast = useToast();
  const [chosen, setChosen] = useState<Recipe | null>(null);
  const proceed = async (r: Recipe) => {
    navigate(`/new/${await createDraft(draftOf(r))}`);
    toast('מילאתי בשבילך. כדאי לעבור ולבדוק.');
  };
  return (
    <section>
      <Heading>{recipes.length === 1 ? 'אין בספר, אבל יש לי רעיון' : 'אין בספר, אבל יש לי רעיונות'}</Heading>
      <ul className="rows">
        {recipes.map((r) => (
          <RecipeRow key={r.id} recipe={r} note={totalMinutes(r) > 0 ? formatMinutes(totalMinutes(r)) : undefined} onOpen={() => setChosen(r)} />
        ))}
      </ul>
      {chosen && (
        <Sheet
          title="רעיון למתכון"
          tall
          onClose={() => setChosen(null)}
          foot={
            <button className="btn btn-primary btn-xl" onClick={() => proceed(chosen)}>
              להמשיך עם המתכון הזה
            </button>
          }
        >
          <RecipePreview recipe={chosen} />
        </Sheet>
      )}
    </section>
  );
}

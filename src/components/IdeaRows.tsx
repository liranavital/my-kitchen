import { useState } from 'react';
import type { Recipe } from '../types';
import { navigate } from '../hooks/useHashRoute';
import { createDraft } from '../lib/drafts';
import { draftOf } from '../lib/recipeSearch/demo';
import { formatMinutes } from '../lib/timers';
import { totalMinutes } from './RecipeCard';
import RecipePreview from './RecipePreview';
import RecipeRow from './RecipeRow';
import Sheet from './Sheet';
import { useToast } from './Toast';

/** מתכונים של האפליקציה שעוד לא בספר. נגיעה אחת פותחת אותם, ומשם אפשר להמשיך לטופס */
export default function IdeaRows({ ideas }: { ideas: Recipe[] }) {
  const toast = useToast();
  const [chosen, setChosen] = useState<Recipe | null>(null);
  const proceed = async (r: Recipe) => {
    navigate(`/new/${await createDraft(draftOf(r))}`);
    toast('מילאתי בשבילך. כדאי לעבור ולבדוק.');
  };
  return (
    <>
      <ul className="rows">
        {ideas.map((r) => (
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
    </>
  );
}

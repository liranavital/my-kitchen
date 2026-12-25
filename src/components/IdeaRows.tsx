import { useState } from 'react';
import type { Recipe } from '../types';
import { draftOf } from '../lib/recipeSearch/demo';
import { formatMinutes } from '../lib/timers';
import AddToBook, { type AddToBookFn } from './AddToBook';
import { totalMinutes } from './RecipeCard';
import RecipePreview from './RecipePreview';
import RecipeRow from './RecipeRow';
import Sheet from './Sheet';

/** מתכונים של האפליקציה שעוד לא בספר. נגיעה אחת פותחת אותם, ועוד אחת מכניסה אותם לספר */
export default function IdeaRows({ ideas, onAdd }: { ideas: Recipe[]; onAdd: AddToBookFn }) {
  const [chosen, setChosen] = useState<Recipe | null>(null);
  return (
    <>
      <ul className="rows">
        {ideas.map((r) => (
          <RecipeRow key={r.id} recipe={r} note={totalMinutes(r) > 0 ? formatMinutes(totalMinutes(r)) : undefined} onOpen={() => setChosen(r)} />
        ))}
      </ul>
      {chosen && (
        <Sheet title="רעיון למתכון" tall onClose={() => setChosen(null)} foot={<AddToBook recipe={draftOf(chosen)} onAdd={onAdd} />}>
          <RecipePreview recipe={chosen} />
        </Sheet>
      )}
    </>
  );
}

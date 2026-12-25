import { useState } from 'react';
import type { Recipe } from '../types';
import { draftOf } from '../lib/recipeSearch/demo';
import { timeLabel } from '../lib/waiting';
import AddToBook, { type AddToBookFn } from './AddToBook';
import RecipePreview from './RecipePreview';
import RecipeRow from './RecipeRow';
import Sheet from './Sheet';

/** מתכונים של האפליקציה שעוד לא בספר. נגיעה אחת פותחת אותם, ועוד אחת מכניסה אותם לספר */
export default function IdeaRows({ ideas, onAdd, note = timeLabel }: { ideas: Recipe[]; onAdd: AddToBookFn; note?: (r: Recipe) => string }) {
  const [chosen, setChosen] = useState<Recipe | null>(null);
  return (
    <>
      <ul className="rows">
        {ideas.map((r) => (
          <RecipeRow key={r.id} recipe={r} note={note(r) || undefined} onOpen={() => setChosen(r)} />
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

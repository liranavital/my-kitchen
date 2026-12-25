import { useEffect, useState } from 'react';
import type { Recipe, RecipeDraft } from '../../types';
import { goBack, navigate } from '../../hooks/useHashRoute';
import { deleteDraft, editDraftId, getDraft } from '../../lib/drafts';
import RecipeForm from './RecipeForm';

/** מחבר בין הטופס לטיוטה השמורה: מתכון חדש לפי draftId, או עריכה של מתכון קיים */
export default function EditRecipe({ recipe, draftId, recipes, onSave }: { recipe?: Recipe; draftId?: string; recipes: Recipe[]; onSave: (r: Recipe) => Promise<void> }) {
  const id = recipe ? editDraftId(recipe.id) : draftId!;
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  useEffect(() => {
    getDraft(id).then((d) => setDraft(d?.draft ?? recipe ?? {}));
  }, [id]);
  if (!draft) return null;
  return (
    <RecipeForm
      draftId={id}
      draft={draft}
      recipe={recipe}
      isFirstOwn={!recipe && !recipes.some((r) => !r.id.startsWith('seed-'))}
      onSave={async (r) => {
        await onSave(r);
        await deleteDraft(id);
        if (recipe) goBack(`/recipe/${encodeURIComponent(r.id)}`);
        else navigate(`/recipe/${encodeURIComponent(r.id)}`, true);
      }}
    />
  );
}

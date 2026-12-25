import { useEffect, useState } from 'react';
import type { Recipe, RecipeDraft } from '../../types';
import { goBack, navigate } from '../../hooks/useHashRoute';
import { deleteDraft, editDraftId, getDraft } from '../../lib/drafts';
import RecipeForm from './RecipeForm';

/** מחבר בין הטופס למה שנשמר באמצע הכתיבה: מתכון חדש לפי draftId, או עריכה של מתכון קיים */
export default function EditRecipe({ recipe, draftId, recipes, onSave }: { recipe?: Recipe; draftId?: string; recipes: Recipe[]; onSave: (r: Recipe) => Promise<void> }) {
  const id = recipe ? editDraftId(recipe.id) : draftId!;
  const [start, setStart] = useState<{ draft: RecipeDraft; resumed: boolean } | null>(null);
  useEffect(() => {
    const begin = (draft?: RecipeDraft) => setStart({ draft: { ...recipe, ...draft }, resumed: !!draft });
    getDraft(id).then(
      (d) => begin(d?.draft),
      () => begin(),
    );
  }, [id]);
  if (!start) return null;
  return (
    <RecipeForm
      // חזרה למתכון כמו שהיה מתחילה טופס חדש
      key={String(start.resumed)}
      draftId={id}
      draft={start.draft}
      resumed={start.resumed}
      recipe={recipe}
      isFirstOwn={!recipe && !recipes.some((r) => !r.id.startsWith('seed-'))}
      onDiscard={async () => {
        await deleteDraft(id);
        await getDraft(id); // פותח מחדש לכתיבה: מה שתכתוב מעכשיו נשמר כרגיל
        setStart({ draft: recipe ?? {}, resumed: false });
      }}
      onSave={async (r) => {
        await onSave(r);
        // המתכון כבר בספר. אם המחיקה כאן תיכשל, במקרה הגרוע הוא יופיע גם ב"מתכונים שהתחלת"
        await deleteDraft(id).catch(() => undefined);
        if (recipe) goBack(`/recipe/${encodeURIComponent(r.id)}`);
        else navigate(`/recipe/${encodeURIComponent(r.id)}`, true);
      }}
    />
  );
}

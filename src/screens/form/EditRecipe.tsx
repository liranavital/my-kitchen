import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Recipe, RecipeDraft } from '../../types';
import { useToast } from '../../components/Toast';
import { goBack, navigate } from '../../hooks/useHashRoute';
import { deleteDraft, editDraftId, getDraft, restoreDraft } from '../../lib/drafts';
import RecipeForm from './RecipeForm';

/** מחבר בין הטופס למה שנשמר באמצע הכתיבה: מתכון חדש לפי draftId, או עריכה של מתכון קיים */
export default function EditRecipe({ recipe, draftId, recipes, onSave }: { recipe?: Recipe; draftId?: string; recipes: Recipe[]; onSave: (r: Recipe) => Promise<void> }) {
  const toast = useToast();
  const id = recipe ? editDraftId(recipe.id) : draftId!;
  const [start, setStart] = useState<{ draft: RecipeDraft; resumed: boolean } | null>(null);
  useEffect(() => {
    const begin = (draft?: RecipeDraft) => setStart({ draft: { ...recipe, ...draft }, resumed: !!draft });
    getDraft(id).then(
      (d) => begin(d?.draft),
      () => begin(),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps -- מתכון שהשתנה בינתיים (לב, הערה) לא מאפס את מה שהיא כותבת עכשיו
  }, [id]);

  /** מוותרים על התיקון, ומחזיקים אותו עוד רגע: לחיצה אחת בטעות לא מוחקת את מה שהיא כתבה */
  const discard = async (edits: RecipeDraft) => {
    await deleteDraft(id);
    await getDraft(id); // פותח מחדש לכתיבה: מה שתכתוב מעכשיו נשמר כרגיל
    setStart({ draft: recipe ?? {}, resumed: false });
    toast('המתכון נשאר כמו שהיה', { label: 'להחזיר', onClick: () => void takeBack(edits) });
  };
  const takeBack = async (edits: RecipeDraft) => {
    // הטופס מתחלף קודם: ביציאה הוא שומר את מה שבו, ורק אחריו נכתב התיקון שלה
    flushSync(() => setStart({ draft: { ...recipe, ...edits }, resumed: true }));
    await restoreDraft({ id, recipeId: recipe?.id, draft: edits, updatedAt: Date.now() }).catch(() => undefined);
    const form = `/recipe/${encodeURIComponent(recipe!.id)}/edit`;
    if (location.hash !== `#${form}`) navigate(form);
  };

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
      onDiscard={discard}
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

import { useEffect, useState } from 'react';
import type { Recipe, RecipeDraft } from '../../types';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { useBook } from '../../hooks/useRecipes';
import { useBringBack } from '../../hooks/useBringBack';
import { changesFrom, deleteDraft, editDraftId, peekDraft } from '../../lib/drafts';
import { draftToRecipe } from '../../lib/recipe';
import './versions.css';

/** יצאה מהעריכה בלי לשמור (חזרה של הטלפון, או סגירה): הדף מראה את המתכון הישן, ולכן אומרים לה שהתיקון מחכה */
export default function EditWaiting({ recipe }: { recipe: Recipe }) {
  const { save } = useBook();
  const toast = useToast();
  const bringBack = useBringBack();
  const [edits, setEdits] = useState<RecipeDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const id = editDraftId(recipe.id);
  useEffect(() => void peekDraft(id).then((d) => setEdits(d?.draft ?? null)), [recipe]);

  if (!edits || Object.keys(changesFrom(recipe, { ...recipe, ...edits })).length === 0) return null;
  const goOn = () => navigate(`/recipe/${encodeURIComponent(recipe.id)}/edit`);

  const saveNow = async () => {
    const ready = draftToRecipe(edits, recipe);
    if (!ready) return goOn(); // השם נמחק באמצע. הטופס יבקש אותו
    setSaving(true);
    try {
      await save(ready);
    } catch {
      return toast('לא הצלחתי לשמור. התיקון עדיין מחכה כאן, אפשר לנסות שוב.');
    } finally {
      setSaving(false);
    }
    setEdits(null);
    await deleteDraft(id);
    toast('השינויים נשמרו', { label: 'להחזיר', onClick: () => void bringBack(recipe) });
  };

  return (
    <section className="edit-waiting no-print" aria-label="תיקון שלא נשמר">
      <p>יש כאן תיקון שהתחלת, ועוד לא נשמר.</p>
      <div>
        <button className="btn btn-gold btn-sm" onClick={saveNow} disabled={saving}>
          לשמור
        </button>
        <button className="link-btn" onClick={goOn}>
          להמשיך לתקן
        </button>
      </div>
    </section>
  );
}

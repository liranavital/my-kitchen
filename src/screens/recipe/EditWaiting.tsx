import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import { useToast } from '../../components/Toast';
import { navigate } from '../../hooks/useHashRoute';
import { useBook } from '../../hooks/useRecipes';
import { useBringBack } from '../../hooks/useBringBack';
import { changesFrom, deleteDraft, editDraftId, peekDraft, type StoredDraft } from '../../lib/drafts';
import { draftToRecipe } from '../../lib/recipe';
import './versions.css';

/** יצאה מהעריכה בלי לשמור (חזרה של הטלפון, או סגירה): הדף מראה את המתכון הישן, ולכן אומרים לה שהשינויים מחכים */
export default function EditWaiting({ recipe }: { recipe: Recipe }) {
  const { save } = useBook();
  const toast = useToast();
  const bringBack = useBringBack();
  const [waiting, setWaiting] = useState<StoredDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const id = editDraftId(recipe.id);
  useEffect(() => void peekDraft(id).then(setWaiting), [id, recipe]);
  const edits = waiting?.draft;

  if (!edits || Object.keys(changesFrom(recipe, { ...recipe, ...edits })).length === 0) return null;
  // המתכון התחלף מאז, למשל כי החזירה גרסה קודמת. לא שומרים מעליו בלי שתראה מה יוצא
  const changedSince = recipe.updatedAt > waiting.updatedAt;
  const goOn = () => navigate(`/recipe/${encodeURIComponent(recipe.id)}/edit`);

  const saveNow = async () => {
    const ready = draftToRecipe(edits, recipe);
    if (!ready) return goOn(); // השם נמחק באמצע. הטופס יבקש אותו
    setSaving(true);
    try {
      await save(ready);
    } catch {
      return toast('לא הצלחתי לשמור. השינויים עדיין מחכים כאן, אפשר לנסות שוב.');
    } finally {
      setSaving(false);
    }
    setWaiting(null);
    await deleteDraft(id);
    toast('השינויים נשמרו', { label: 'להחזיר כמו שהיה', onClick: () => void bringBack(recipe) });
  };

  return (
    <section className="edit-waiting no-print" aria-label="שינויים שלא נשמרו">
      <p>יש כאן שינויים שהתחלת, ועוד לא נשמרו.</p>
      <div>
        {!changedSince && (
          <button className="btn btn-gold btn-sm" onClick={saveNow} disabled={saving}>
            לשמור
          </button>
        )}
        <button className={changedSince ? 'btn btn-gold btn-sm' : 'link-btn'} onClick={goOn}>
          להמשיך לערוך
        </button>
      </div>
    </section>
  );
}

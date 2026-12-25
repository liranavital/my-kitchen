import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import { useToast } from '../../components/Toast';
import type { BookApi } from '../../hooks/useRecipes';
import { timeAgo } from '../../lib/cooked';
import { isStillDeleted, listDeleted, TRASH_DAYS, type DeletedRecipe } from '../../lib/storage';

/** מתכונים שנמחקו ועוד אפשר להחזיר. כשאין כאלה, אין מה להציג */
export default function DeletedPanel({ recipes, onRestore }: { recipes: Recipe[]; onRestore: BookApi['restore'] }) {
  const toast = useToast();
  const [deleted, setDeleted] = useState<DeletedRecipe[]>([]);
  // נקרא שוב אחרי כל שינוי בספר, כי החזרה מוציאה מתכון מהרשימה
  useEffect(() => void listDeleted().then(setDeleted, () => undefined), [recipes]);

  const list = deleted.filter((d) => isStillDeleted(d, recipes));
  if (list.length === 0) return null;
  return (
    <section className="panel">
      <h2>מתכונים שהורדת</h2>
      <p className="hint">הם מחכים כאן {TRASH_DAYS} יום, למקרה שתתחרטי.</p>
      <ul className="settings-rows">
        {list.map(({ id, recipe, deletedAt }) => (
          <li key={id} className="deleted-row">
            <span>
              <strong>{recipe.title}</strong>
              <small>ירד מהספר {timeAgo(deletedAt)}</small>
            </span>
            <button
              className="btn btn-ghost btn-sm"
              aria-label={`להחזיר את ${recipe.title}`}
              onClick={() =>
                onRestore(id).then(
                  () => toast('המתכון חזר לספר'),
                  () => toast('לא הצלחתי להחזיר אותו. אפשר לנסות שוב.'),
                )
              }
            >
              להחזיר
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { categoryOf, type Recipe } from '../types';
import { decodeRecipe } from '../lib/shareLink';
import { navigate } from '../hooks/useHashRoute';
import PageHeader from './PageHeader';
import { RecipeImage } from './RecipeCard';

type Shared = Awaited<ReturnType<typeof decodeRecipe>>;

/** מסך שנפתח מקישור ששלחו ב-WhatsApp: "דודה שלחה לך מתכון" – והוספה בלחיצה */
export default function ImportRecipe({ data, recipes, onImport }: { data: string; recipes: Recipe[]; onImport: (r: Recipe) => Promise<void> }) {
  const [shared, setShared] = useState<Shared | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    decodeRecipe(data).then(setShared, () => setError(true));
  }, [data]);

  const existing = shared ? recipes.find((r) => r.id === shared.id) : undefined;

  const save = async () => {
    if (!shared) return;
    const now = Date.now();
    await onImport({
      ...shared,
      category: categoryOf(shared.category).id,
      secretNotes: shared.secretNotes ?? '',
      favorite: existing?.favorite ?? false,
      image: existing?.image,
      cookedCount: existing?.cookedCount,
      lastCooked: existing?.lastCooked,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    navigate(`/recipe/${encodeURIComponent(shared.id)}`, true);
  };

  return (
    <div className="import-page page">
      <PageHeader title="קיבלת מתכון" back="/" />
      {error ? (
        <div className="empty">
          <div className="empty-emoji">🔗</div>
          <p>הקישור לא שלם. אפשר לבקש שישלחו אותו שוב.</p>
          <button className="btn btn-ghost" onClick={() => navigate('/', true)}>
            לספר המתכונים
          </button>
        </div>
      ) : !shared ? (
        <div className="empty">
          <span className="spinner" />
        </div>
      ) : (
        <div className="import-card">
          <RecipeImage recipe={{ ...shared, favorite: false, createdAt: 0, updatedAt: 0, secretNotes: '' } as Recipe} className="import-img" />
          <div className="import-body">
            <p className="eyebrow">💌 שלחו לך מתכון{shared.from ? ` של ${shared.from}` : ''}</p>
            <h2>{shared.title}</h2>
            <p className="hint">
              {shared.ingredients.filter((l) => !l.trim().endsWith(':')).length} מצרכים · {shared.steps.length} שלבים · {shared.servings} מנות
            </p>
            <button className="btn btn-primary btn-xl" onClick={save}>
              {existing ? 'עדכון המתכון בספר שלי' : 'הוספה לספר שלי ❤️'}
            </button>
            {existing && <p className="hint small">כבר יש לך את המתכון הזה – העדכון ישמור את התמונה, המועדפים ויומן הבישולים שלך.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

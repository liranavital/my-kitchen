import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import { decodeRecipe, sameRecipe, type SharedRecipe } from '../../lib/shareLink';
import { newId } from '../../lib/recipe';
import { isIOS, isStandalone } from '../../lib/install';
import { navigate } from '../../hooks/useHashRoute';
import BackHeader from '../../components/BackHeader';
import './import.css';
import RecipeImage from '../../components/RecipeImage';
import { useToast } from '../../components/Toast';

/**
 * מסך שנפתח מקישור ששלחו ב-WhatsApp: "שלחו לך מתכון" – והוספה בלחיצה.
 * מתכון מקישור אף פעם לא דורס מתכון שלה: הוא נכנס כמתכון חדש (או שמראים שכבר יש אותו).
 */
export default function ImportRecipe({ data, recipes, onImport }: { data: string; recipes: Recipe[]; onImport: (r: Recipe) => Promise<void> }) {
  const toast = useToast();
  const [shared, setShared] = useState<SharedRecipe | null>(null);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  // נקבע פעם אחת כשהמתכון נטען – כדי שהמסך לא "יקפוץ" אחרי השמירה
  const [duplicate, setDuplicate] = useState<Recipe | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    decodeRecipe(data).then(
      (r) => {
        if (!alive) return;
        setShared(r);
        setDuplicate(recipes.find((x) => sameRecipe(x, r)) ?? null);
      },
      () => alive && setError(true),
    );
    return () => {
      alive = false;
    };
    // recipes בכוונה לא בתלויות: ההשוואה נעשית פעם אחת, לפני השמירה
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // באייפון, קישור מ-WhatsApp נפתח בספארי – והאחסון של ספארי נפרד מהאפליקציה שבמסך הבית
  const inSafariOnIOS = isIOS() && !isStandalone();

  const save = async () => {
    if (!shared || saving) return;
    setSaving(true);
    const now = Date.now();
    const id = newId();
    try {
      await onImport({
        ...shared,
        id,
        favorite: false,
        createdAt: now,
        updatedAt: now,
      });
    } catch {
      setSaving(false);
      toast('לא הצלחתי לשמור את המתכון – אפשר לנסות שוב');
      return;
    }
    toast('המתכון נוסף לספר שלך ❤️');
    navigate(`/recipe/${encodeURIComponent(id)}`, true);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      toast('הקישור הועתק 📋');
    } catch {
      toast('לא הצלחתי להעתיק – אפשר לסמן את הכתובת ולהעתיק');
    }
  };

  return (
    <div className="import-page page">
      <BackHeader title="קיבלת מתכון" />
      {error ? (
        <div className="empty">
          <div className="empty-emoji">🔗</div>
          <p>הקישור לא שלם או לא תקין. אפשר לבקש שישלחו אותו שוב.</p>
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
          <RecipeImage recipe={{ ...shared, favorite: false, createdAt: 0, updatedAt: 0 } as Recipe} className="import-img" />
          <div className="import-body">
            <p className="eyebrow">💌 שלחו לך מתכון{shared.from ? ` של ${shared.from}` : ''}</p>
            <h2>{shared.title}</h2>
            <p className="hint">
              {shared.ingredients.filter((l) => !l.trim().endsWith(':')).length} מצרכים · {shared.steps.length} שלבים · {shared.servings} מנות
            </p>

            {duplicate ? (
              <>
                <p className="import-note">כבר יש לך את המתכון הזה בספר 🙂</p>
                <button className="btn btn-primary btn-xl" onClick={() => navigate(`/recipe/${encodeURIComponent(duplicate.id)}`, true)}>
                  לפתוח אותו
                </button>
              </>
            ) : inSafariOnIOS ? (
              <>
                <div className="import-note">
                  <strong>הקישור נפתח בספארי.</strong> כדי שהמתכון ייכנס לאפליקציה שבמסך הבית:
                  <ol>
                    <li>לוחצים "העתקת הקישור"</li>
                    <li>פותחים את "המטבח של אמא" ממסך הבית</li>
                    <li>"מתכון" ← "הדבקה חכמה" ← "הדבקה מהלוח"</li>
                  </ol>
                </div>
                <button className="btn btn-primary btn-xl" onClick={copyLink}>
                  📋 העתקת הקישור
                </button>
                <button className="btn btn-ghost btn-block" onClick={save} disabled={saving}>
                  להוסיף כאן, בספארי
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-xl" onClick={save} disabled={saving}>
                הוספה לספר שלי ❤️
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

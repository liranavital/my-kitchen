import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import BackHeader from '../../components/BackHeader';
import HowTo from '../../components/HowTo';
import RecipePreview from '../../components/RecipePreview';
import { useToast } from '../../components/Toast';
import { PROFILE } from '../../data/profile';
import { navigate } from '../../hooks/useHashRoute';
import { isIOS, isStandalone } from '../../lib/install';
import { newId } from '../../lib/recipe';
import { normalize } from '../../lib/search';
import { decodeRecipe, sameRecipe, type SharedRecipe } from '../../lib/shareLink';
import './import.css';

/**
 * מתכון שהמשפחה שלחה בקישור. הוא אף פעם לא דורס מתכון שלה: נכנס כמתכון חדש, או שמראים שכבר יש אותו.
 */
export default function ImportRecipe({ data, recipes, onImport }: { data: string; recipes: Recipe[]; onImport: (r: Recipe) => Promise<void> }) {
  const toast = useToast();
  const [shared, setShared] = useState<SharedRecipe | null>(null);
  const [broken, setBroken] = useState(false);
  const [saving, setSaving] = useState(false);
  /** נקבע פעם אחת כשהמתכון נפתח, כדי שהמסך לא יקפוץ אחרי השמירה */
  const [own, setOwn] = useState<{ same?: Recipe; sameName?: boolean }>({});

  useEffect(() => {
    let alive = true;
    setBroken(false);
    decodeRecipe(data).then(
      (r) => {
        if (!alive) return;
        setOwn({ same: recipes.find((x) => sameRecipe(x, r)), sameName: recipes.some((x) => normalize(x.title) === normalize(r.title)) });
        setShared(r);
      },
      () => alive && setBroken(true),
    );
    return () => {
      alive = false;
    };
  }, [data]);

  const save = async () => {
    if (!shared || saving) return;
    setSaving(true);
    const now = Date.now();
    const recipe: Recipe = { ...shared, id: newId(), favorite: false, createdAt: now, updatedAt: now };
    try {
      await onImport(recipe);
    } catch {
      setSaving(false);
      toast('לא הצלחתי להוסיף את המתכון. אפשר לנסות שוב.');
      return;
    }
    toast('המתכון בספר שלך');
    navigate(`/recipe/${encodeURIComponent(recipe.id)}`, true);
  };

  if (broken)
    return (
      <div className="page">
        <BackHeader title="מתכון בשבילך" />
        <div className="empty">
          <h2>הקישור לא שלם</h2>
          <p>כנראה חלק ממנו נחתך בדרך. אפשר לבקש שישלחו אותו שוב.</p>
          <button className="btn btn-primary" onClick={() => navigate('/', true)}>
            לספר המתכונים
          </button>
        </div>
      </div>
    );

  return (
    <div className="page import-page">
      <BackHeader title="מתכון בשבילך" />
      {shared && (
        <RecipePreview recipe={shared} kicker={shared.from ? `שלחו לך מתכון של ${shared.from}` : 'שלחו לך מתכון'}>
          <div className="import-action">
            {own.same ? (
              <>
                <p>המתכון הזה כבר בספר שלך.</p>
                <button className="btn btn-primary btn-xl" onClick={() => navigate(`/recipe/${encodeURIComponent(own.same!.id)}`, true)}>
                  לפתוח אותו
                </button>
              </>
            ) : isIOS() && !isStandalone() ? (
              <MoveToApp onSaveHere={save} saving={saving} />
            ) : (
              <>
                {own.sameName && <p>יש לך כבר מתכון בשם הזה. שניהם יישארו בספר.</p>}
                <button className="btn btn-primary btn-xl" onClick={save} disabled={saving}>
                  להוסיף לספר שלי
                </button>
              </>
            )}
          </div>
        </RecipePreview>
      )}
    </div>
  );
}

/**
 * באייפון קישור מ-WhatsApp נפתח בספארי, והספר שבספארי נפרד מהספר שבאפליקציה שעל מסך הבית.
 * אין דרך לעבור ביניהם אוטומטית, ולכן מעתיקים את הקישור ומדביקים באפליקציה.
 */
function MoveToApp({ onSaveHere, saving }: { onSaveHere: () => void; saving: boolean }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      toast('לא הצלחתי להעתיק. אפשר לחזור להודעה, ללחוץ עליה לחיצה ארוכה ולבחור "העתקה".');
    }
  };
  return (
    <>
      <p>עוד רגע הוא אצלך בספר:</p>
      <HowTo
        done={copied ? 1 : 0}
        steps={[
          <button className={`btn ${copied ? 'btn-olive' : 'btn-primary'}`} onClick={copy}>
            {copied ? 'הקישור הועתק' : 'להעתיק את הקישור'}
          </button>,
          `פותחים את "${PROFILE.appTitle}" מהמסך של הטלפון`,
          'לוחצים "הוספה", אחר כך "יש לי קישור או הודעה", ואז "להדביק"',
        ]}
      />
      <button className="link-btn" onClick={onSaveHere} disabled={saving}>
        להוסיף כאן, בלי האפליקציה
      </button>
    </>
  );
}

import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import type { BookApi } from '../../hooks/useRecipes';
import { copyName, copyReminder, copyWasSent, lastCopyAt, lastCopyText, mergeText, sendCopy, waitingCopyAt } from '../../lib/backup';
import { listDrafts, type StoredDraft } from '../../lib/drafts';
import RestoreSheet from './RestoreSheet';

/** עותק של הספר מחוץ לטלפון: מתי נשלח האחרון, לשלוח חדש, ולהחזיר מתוך עותק */
export default function CopyPanel({ recipes, damaged, onMerge }: { recipes: Recipe[]; damaged: number; onMerge: BookApi['merge'] }) {
  const toast = useToast();
  /** null: עוד לא יודעים */
  const [last, setLast] = useState<number | undefined | null>(null);
  const [sending, setSending] = useState(false);
  const [restoring, setRestoring] = useState(false);
  /** מתי ירד עותק לטלפון במקום להישלח. ההסבר נשאר על המסך עד שהוא נשלח: בהודעה שנעלמת היא לא הייתה מספיקה לקרוא איפה הוא */
  const [waiting, setWaiting] = useState<number>();
  /** נקרא מראש: אחרי הלחיצה הטלפון לא נותן לחכות לשום דבר לפני השליחה */
  const [unfinished, setUnfinished] = useState<StoredDraft[] | null>(null);
  const refresh = async () => {
    setWaiting(await waitingCopyAt());
    setLast(await lastCopyAt());
  };
  useEffect(() => {
    void refresh();
    void listDrafts().then(setUnfinished);
  }, []);

  const send = async () => {
    setSending(true);
    try {
      const result = await sendCopy(recipes, Date.now(), unfinished ?? []);
      if (result === 'sent') toast('העותק נשלח');
      await refresh();
    } catch {
      toast('לא הצלחתי להכין עותק. אפשר לנסות שוב.');
    } finally {
      setSending(false);
    }
  };

  const reminder = last === null ? null : copyReminder(recipes, last);
  return (
    <section className="panel">
      <h2>עותק של הספר</h2>
      {/* התזכורת מחליפה את ההסבר הקבוע, כדי שלא יהיו שני טקסטים שאומרים כמעט אותו דבר */}
      {reminder ? (
        <p className="copy-note">{reminder}</p>
      ) : (
        <p className="hint">שולחים את כל המתכונים לעצמך או למישהו מהמשפחה. אם הטלפון יתקלקל או יתחלף בחדש, מחזירים אותם משם.</p>
      )}
      {damaged > 0 && (
        <p className="copy-note">
          {damaged === 1 ? 'מתכון אחד לא נפתח. הוא לא נמחק' : `${damaged} מתכונים לא נפתחו. הם לא נמחקו`}, ואם יש לך עותק של הספר אפשר להחזיר ממנו.
        </p>
      )}
      <button className="btn btn-primary btn-xl copy-send" onClick={send} disabled={sending || !unfinished || recipes.length === 0}>
        <Icon name="share" /> לשלוח עותק
      </button>
      {waiting && (
        <div className="copy-note">
          <p role="status">
            העותק ירד לטלפון, למקום שנקרא <b>הורדות</b>. קוראים לו <b>{copyName(waiting)}</b>. כדאי לשלוח אותו משם לעצמך, בוואטסאפ או במייל.
          </p>
          <button className="link-btn" onClick={() => copyWasSent(waiting).then(refresh, () => toast('לא הצלחתי לרשום את זה. אפשר לנסות שוב.'))}>
            כבר שלחתי אותו
          </button>
        </div>
      )}
      <div className="copy-foot">
        <p className={`copy-status ${last ? 'done' : ''}`}>
          {last !== null && (
            <>
              {last && <Icon name="check" size={22} />}
              {waiting && !last ? 'העותק ירד לטלפון, ועוד לא נשלח' : lastCopyText(last)}
            </>
          )}
        </p>
        <button className="link-btn" onClick={() => setRestoring(true)}>
          להחזיר מתוך עותק
        </button>
      </div>
      {restoring && (
        <RestoreSheet
          recipes={recipes}
          onClose={() => setRestoring(false)}
          onRestore={async (copy, newPhone) => {
            const result = await onMerge(copy, newPhone);
            toast(newPhone ? 'המתכונים שלך חזרו לספר' : result.added + result.updated ? mergeText(result) : 'מה שהיה חסר חזר לספר');
            setRestoring(false);
          }}
        />
      )}
    </section>
  );
}

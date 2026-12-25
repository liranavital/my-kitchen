import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import type { BookApi } from '../../hooks/useRecipes';
import { copyName, copyReminder, lastCopyAt, lastCopyText, mergeText, sendCopy } from '../../lib/backup';
import RestoreSheet from './RestoreSheet';

/** עותק של הספר מחוץ לטלפון: מתי נשלח האחרון, לשלוח חדש, ולהחזיר מתוך עותק */
export default function CopyPanel({ recipes, damaged, onMerge }: { recipes: Recipe[]; damaged: number; onMerge: BookApi['merge'] }) {
  const toast = useToast();
  /** null: עוד לא יודעים */
  const [last, setLast] = useState<number | undefined | null>(null);
  const [sending, setSending] = useState(false);
  const [restoring, setRestoring] = useState(false);
  /** השם של עותק שירד לטלפון במקום להישלח. ההסבר נשאר על המסך: בהודעה שנעלמת היא לא הייתה מספיקה לקרוא איפה הוא */
  const [downloaded, setDownloaded] = useState('');
  useEffect(() => void lastCopyAt().then(setLast), []);

  const send = async () => {
    setSending(true);
    try {
      const result = await sendCopy(recipes);
      if (result === 'sent') toast('העותק נשלח');
      setDownloaded(result === 'downloaded' ? copyName() : '');
      setLast(await lastCopyAt());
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
      <button className="btn btn-primary btn-xl copy-send" onClick={send} disabled={sending || recipes.length === 0}>
        <Icon name="share" /> לשלוח עותק
      </button>
      {downloaded && (
        <p className="copy-note" role="status">
          העותק יורד לטלפון, למקום שנקרא <b>הורדות</b>. קוראים לו <b>{downloaded}</b>. כדאי לשלוח אותו משם לעצמך, בוואטסאפ או במייל.
        </p>
      )}
      <div className="copy-foot">
        <p className={`copy-status ${last ? 'done' : ''}`}>
          {last !== null && (
            <>
              {last && <Icon name="check" size={22} />}
              {lastCopyText(last)}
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
          onRestore={async (list) => {
            toast(mergeText(await onMerge(list)));
            setRestoring(false);
          }}
        />
      )}
    </section>
  );
}

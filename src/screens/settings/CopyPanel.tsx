import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import type { BookApi } from '../../hooks/useRecipes';
import { copyReminder, lastCopyAt, lastCopyText, mergeText, sendCopy } from '../../lib/backup';
import RestoreSheet from './RestoreSheet';

/** עותק של הספר מחוץ לטלפון: מתי נשלח האחרון, לשלוח חדש, ולהחזיר מתוך עותק */
export default function CopyPanel({ recipes, damaged, onMerge }: { recipes: Recipe[]; damaged: number; onMerge: BookApi['merge'] }) {
  const toast = useToast();
  /** null: עוד לא יודעים */
  const [last, setLast] = useState<number | undefined | null>(null);
  const [sending, setSending] = useState(false);
  const [restoring, setRestoring] = useState(false);
  useEffect(() => void lastCopyAt().then(setLast), []);

  const send = async () => {
    setSending(true);
    try {
      const result = await sendCopy(recipes);
      if (result === 'sent') toast('העותק נשלח');
      if (result === 'downloaded') toast('העותק ירד לטלפון. הוא מחכה בהורדות.');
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
      {reminder ? <p className="copy-note">{reminder}</p> : <p className="hint">שולחים את כל המתכונים לעצמך או למישהו מהמשפחה. אם הטלפון יתקלקל, אפשר להחזיר אותם משם.</p>}
      {damaged > 0 && (
        <p className="copy-note">
          {damaged === 1 ? 'מתכון אחד לא נפתח. הוא לא נמחק' : `${damaged} מתכונים לא נפתחו. הם לא נמחקו`}, ואם יש לך עותק של הספר אפשר להחזיר ממנו.
        </p>
      )}
      <p className={`copy-status ${last ? 'done' : ''}`}>
        {last !== null && (
          <>
            <Icon name={last ? 'check' : 'book'} size={22} />
            {lastCopyText(last)}
          </>
        )}
      </p>
      <button className="btn btn-primary btn-xl" onClick={send} disabled={sending || recipes.length === 0}>
        <Icon name="share" /> לשלוח עותק
      </button>
      <button className="link-btn copy-restore" onClick={() => setRestoring(true)}>
        להחזיר מתוך עותק
      </button>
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

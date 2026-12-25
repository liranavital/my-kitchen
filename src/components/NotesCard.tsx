import { useEffect, useRef, useState } from 'react';
import GrowingField from './GrowingField';
import Icon from './Icon';
import { useToast } from './Toast';

/**
 * ההערות של אמא, כמו פתק שמודבק על הדף. כותבים ישר עליו.
 * נשמר כשמסיימים, וגם כשיוצאים מהמסך או מהאפליקציה באמצע.
 */
export default function NotesCard({ notes, onSave }: { notes: string; onSave: (notes: string) => Promise<void> }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(notes);

  const save = async () => {
    if (text.trim() === notes.trim()) return true;
    try {
      await onSave(text.trim());
      return true;
    } catch {
      toast('לא הצלחתי לשמור את ההערה. היא עדיין כאן, אפשר לנסות שוב.');
      return false;
    }
  };
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => {
    if (!editing) return;
    const onHide = () => document.visibilityState === 'hidden' && latest.current();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      latest.current();
    };
  }, [editing]);

  if (!editing && !notes.trim()) {
    return (
      <button
        className="note-add no-print"
        onClick={() => {
          setText('');
          setEditing(true);
        }}
      >
        <Icon name="edit" size={22} /> להוסיף הערה שלי
      </button>
    );
  }
  return (
    <section className="note">
      <h2>הערות</h2>
      {editing ? (
        <>
          <GrowingField
            enterKeyHint="enter"
            aria-label="ההערות שלי"
            autoFocus
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="למשל: בפעם הבאה פחות סוכר"
          />
          <button className="btn btn-olive" onClick={async () => (await save()) && setEditing(false)}>
            <Icon name="check" /> סיימתי
          </button>
        </>
      ) : (
        <>
          <p>{notes}</p>
          <button
            className="link-btn no-print"
            onClick={() => {
              setText(notes);
              setEditing(true);
            }}
          >
            לשנות את ההערה
          </button>
        </>
      )}
    </section>
  );
}

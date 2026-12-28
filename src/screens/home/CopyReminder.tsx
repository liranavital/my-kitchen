import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import { navigate } from '../../hooks/useHashRoute';
import { copyReminder, knownCopyAt, lastCopyAt } from '../../lib/backup';

const LATER_KEY = 'mk:copyLater';
const REST = 14 * 24 * 60 * 60 * 1000;
const resting = () => Date.now() - Number(localStorage.getItem(LATER_KEY) ?? 0) < REST;

/** הספר נמצא רק בטלפון אחד. כשיש מה לאבד מזכירים בעדינות, ו"לא עכשיו" משתיק לשבועיים */
export default function CopyReminder({ recipes }: { recipes: Recipe[] }) {
  // כשחוזרים ממתכון התזכורת כבר כאן בציור הראשון. אם היא מגיעה רגע אחר כך, הרשימה שמתחתיה זזה
  const [last, setLast] = useState(knownCopyAt);
  const [quiet, setQuiet] = useState(resting);
  useEffect(() => void lastCopyAt().then(setLast), []);

  const text = quiet || last === null ? null : copyReminder(recipes, last);
  if (!text) return null;
  return (
    <section className="copy-reminder">
      <p>{text}</p>
      <div>
        <button className="btn btn-gold" onClick={() => navigate('/settings')}>
          לשלוח עותק
        </button>
        <button
          className="link-btn"
          onClick={() => {
            localStorage.setItem(LATER_KEY, String(Date.now()));
            setQuiet(true);
          }}
        >
          לא עכשיו
        </button>
      </div>
    </section>
  );
}

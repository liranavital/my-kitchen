import { useState } from 'react';
import Sheet from '../../components/Sheet';
import { formatMinutes } from '../../lib/timers';

/** שתי שורות מלאות של שלושה. 45 נכנס רק כשאחד מהאחרים כבר כתוב בשלב */
const QUICK = [5, 10, 15, 20, 30, 60, 45];
const SHOWN = 6;

/** stepMinutes: הזמנים שכתובים בשלב שעל המסך. זמן הבישול של כל המתכון רק היה מבלבל כאן */
export default function TimerSheet({ stepMinutes, onStart, onClose }: { stepMinutes: number[]; onStart: (minutes: number) => void; onClose: () => void }) {
  const [own, setOwn] = useState('');
  const minutes = Number(own);
  return (
    <Sheet title="טיימר לכמה זמן?" onClose={onClose}>
      {stepMinutes.map((m) => (
        <button key={m} className="btn btn-gold btn-xl" onClick={() => onStart(m)}>
          {formatMinutes(m)}, כמו בשלב הזה
        </button>
      ))}
      <div className="timer-quick">
        {QUICK.filter((m) => !stepMinutes.includes(m)).slice(0, SHOWN).sort((a, b) => a - b).map((m) => (
          <button key={m} className="btn btn-ghost" onClick={() => onStart(m)}>
            {formatMinutes(m)}
          </button>
        ))}
      </div>
      <form
        className="timer-own"
        onSubmit={(e) => {
          e.preventDefault();
          if (minutes > 0) onStart(minutes);
        }}
      >
        <input className="input" inputMode="numeric" value={own} onChange={(e) => setOwn(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="זמן אחר, בדקות" aria-label="זמן אחר, בדקות" />
        <button className="btn btn-gold" disabled={!(minutes > 0)}>
          להפעיל
        </button>
      </form>
      <p className="hint">משאירים את הספר פתוח, כדי לשמוע את הצלצול.</p>
    </Sheet>
  );
}

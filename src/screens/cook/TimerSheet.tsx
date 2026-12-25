import { useState } from 'react';
import Sheet from '../../components/Sheet';
import { formatMinutes } from '../../lib/timers';

const QUICK = [5, 10, 15, 20, 30, 45, 60, 90];

export default function TimerSheet({ cookMinutes, onStart, onClose }: { cookMinutes: number; onStart: (minutes: number) => void; onClose: () => void }) {
  const [own, setOwn] = useState('');
  const minutes = Number(own);
  return (
    <Sheet title="טיימר לכמה זמן?" onClose={onClose}>
      {cookMinutes > 0 && !QUICK.includes(cookMinutes) && (
        <button className="btn btn-gold btn-xl" onClick={() => onStart(cookMinutes)}>
          {formatMinutes(cookMinutes)}, כמו במתכון
        </button>
      )}
      <div className="timer-quick">
        {QUICK.map((m) => (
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
      <p className="hint">כדי שהצלצול יישמע, משאירים את האפליקציה פתוחה.</p>
    </Sheet>
  );
}

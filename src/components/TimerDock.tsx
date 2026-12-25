import './timers.css';
import { useEffect, useRef } from 'react';
import { formatClock } from '../lib/timers';
import { remainingSeconds, useTimers } from '../hooks/useTimers';
import { navigate, type Route } from '../hooks/useHashRoute';

/** פס הטיימרים – מוצג בכל מסך כל עוד יש טיימר פעיל */
export default function TimerDock({ route }: { route: Route }) {
  const { timers, now, togglePause, addMinute, remove, stopRinging } = useTimers();
  const ringing = timers.filter((t) => t.ringing);

  // מפנים מקום לפס בתחתית המסך – לפי הגובה האמיתי שלו (גם עם כמה טיימרים וטקסט גדול)
  const dockRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = dockRef.current;
    const set = (h: number) => document.documentElement.style.setProperty('--dock-h', `${Math.ceil(h)}px`);
    if (!el) {
      set(0);
      return;
    }
    set(el.offsetHeight + 8);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => set(el.offsetHeight + 8)) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      set(0);
    };
  }, [timers.length]);

  if (!timers.length) return null;
  return (
    <>
    {ringing.length > 0 && (
      // באייפון אין רטט לאתרים – לכן התראה מלאה על המסך, שאי אפשר לפספס
      <div className="timer-alert" role="alertdialog" aria-label="הזמן נגמר">
        <div className="timer-alert-card">
          <div className="timer-alert-icon">⏰</div>
          <h2>הזמן נגמר!</h2>
          <p>{ringing.map((t) => t.label).join(' · ')}</p>
          <button className="btn btn-light btn-xl" onClick={stopRinging}>
            ✓ עצרתי
          </button>
          <button className="btn btn-glass" onClick={() => ringing.forEach((t) => addMinute(t.id))}>
            עוד דקה
          </button>
        </div>
      </div>
    )}
    <div className="timer-dock" role="region" aria-label="טיימרים" ref={dockRef}>
      {timers.map((t) => {
        const left = remainingSeconds(t, now);
        const paused = t.pausedRemaining !== null;
        const canJump = t.recipeId && !(route.name === 'cook' && route.id === t.recipeId);
        return (
          <div key={t.id} className={`timer ${t.ringing ? 'ringing' : ''} ${paused ? 'paused' : ''}`} role={t.ringing ? 'alert' : undefined}>
            <button
              className="timer-info"
              onClick={() => canJump && navigate(`/recipe/${encodeURIComponent(t.recipeId!)}/cook`)}
              aria-label={canJump ? `${t.label} – מעבר למתכון` : t.label}
            >
              <span className="timer-label">{t.label}</span>
              <span className="timer-clock">{t.ringing ? '⏰ הזמן נגמר!' : formatClock(left)}</span>
              {!t.ringing && (
                <span className="timer-bar" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, (1 - left / t.total) * 100)}%` }} />
                </span>
              )}
            </button>
            <div className="timer-actions">
              {t.ringing ? (
                <>
                  <button className="btn btn-light btn-sm" onClick={() => remove(t.id)}>
                    ✓ עצרתי
                  </button>
                  <button className="mini-btn" onClick={() => addMinute(t.id)} aria-label="עוד דקה">
                    +1
                  </button>
                </>
              ) : (
                <>
                  <button className="mini-btn" onClick={() => togglePause(t.id)} aria-label={paused ? 'המשך' : 'השהיה'}>
                    {paused ? '▶' : '❚❚'}
                  </button>
                  <button className="mini-btn" onClick={() => addMinute(t.id)} aria-label="הוספת דקה">
                    +1
                  </button>
                  <button className="mini-btn" onClick={() => remove(t.id)} aria-label="ביטול טיימר">
                    ✕
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
}

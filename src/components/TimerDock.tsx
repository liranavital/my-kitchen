import { useEffect } from 'react';
import { formatClock } from '../lib/timers';
import { remainingSeconds, useTimers } from '../hooks/useTimers';
import { navigate, type Route } from '../hooks/useHashRoute';

/** פס הטיימרים – מוצג בכל מסך כל עוד יש טיימר פעיל */
export default function TimerDock({ route }: { route: Route }) {
  const { timers, now, togglePause, addMinute, remove } = useTimers();

  // מפנים מקום לפס בתחתית המסך (לכפתורים הצפים ולתוכן)
  useEffect(() => {
    const h = timers.length ? timers.length * 78 + 16 : 0;
    document.documentElement.style.setProperty('--dock-h', `${h}px`);
  }, [timers.length]);

  if (!timers.length) return null;
  return (
    <div className="timer-dock" role="region" aria-label="טיימרים">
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
  );
}

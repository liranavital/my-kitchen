import { useEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { detectDurations, formatClock, formatMinutes } from '../lib/timers';
import { goBack } from '../hooks/useHashRoute';
import { useWakeLock } from '../hooks/useWakeLock';
import { remainingSeconds, useTimers } from '../hooks/useTimers';
import IngredientList from './IngredientList';
import ServingsControl from './ServingsControl';

interface Props {
  recipe: Recipe;
  servings: number;
  onServingsChange: (n: number) => void;
}

const QUICK_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];

export default function CookingMode({ recipe, servings, onServingsChange }: Props) {
  const { supported, locked } = useWakeLock(true);
  const { timers, now, start, togglePause, addMinute, remove } = useTimers();
  const [tab, setTab] = useState<'steps' | 'ingredients'>('steps');
  const [showTimerSheet, setShowTimerSheet] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');
  const progressKey = `mk:progress:${recipe.id}`;
  const [done, setDone] = useState<number[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(progressKey) || '[]');
    } catch {
      return [];
    }
  });
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => sessionStorage.setItem(progressKey, JSON.stringify(done)), [progressKey, done]);

  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const durations = useMemo(() => recipe.steps.map((s) => detectDurations(s)), [recipe.steps]);
  const current = recipe.steps.findIndex((_, i) => !done.includes(i));
  const allDone = recipe.steps.length > 0 && current === -1;
  const progress = recipe.steps.length ? done.length / recipe.steps.length : 0;

  const toggleStep = (i: number) => {
    const wasDone = done.includes(i);
    const next = wasDone ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    if (!wasDone) {
      const nextIdx = recipe.steps.findIndex((_, j) => !next.includes(j));
      if (nextIdx >= 0) {
        window.setTimeout(() => stepRefs.current[nextIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
      }
    }
  };

  const startCustom = (minutes: number, label = `טיימר ${minutes} דק'`) => {
    if (minutes > 0) start(label, Math.round(minutes * 60));
    setShowTimerSheet(false);
    setCustomMinutes('');
  };

  return (
    <div className="cook">
      <header className="cook-header">
        <button className="btn btn-ghost btn-sm" onClick={() => goBack(`/recipe/${encodeURIComponent(recipe.id)}`)}>
          ✕ סיום
        </button>
        <div className="cook-title">
          <h1>{recipe.title}</h1>
          <span className={`wake ${locked ? 'on' : ''}`}>
            {locked ? '💡 המסך יישאר דלוק' : supported ? 'מפעילה מסך דלוק…' : '⚠️ המסך עלול לכבות'}
          </span>
        </div>
        <button className="btn btn-gold btn-sm" onClick={() => setShowTimerSheet(true)}>
          ⏱️ טיימר
        </button>
      </header>

      <div className="progress" aria-label={`התקדמות: ${done.length} מתוך ${recipe.steps.length} שלבים`}>
        <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'steps'} className={tab === 'steps' ? 'active' : ''} onClick={() => setTab('steps')}>
          👣 שלבים ({done.length}/{recipe.steps.length})
        </button>
        <button
          role="tab"
          aria-selected={tab === 'ingredients'}
          className={tab === 'ingredients' ? 'active' : ''}
          onClick={() => setTab('ingredients')}
        >
          🧺 מצרכים
        </button>
      </div>

      {tab === 'ingredients' ? (
        <div className="cook-body">
          <ServingsControl base={recipe.servings} value={servings} onChange={onServingsChange} />
          <IngredientList ingredients={recipe.ingredients} factor={factor} large />
        </div>
      ) : (
        <ol className="cook-steps cook-body">
          {recipe.steps.map((step, i) => {
            const isDone = done.includes(i);
            return (
              <li
                key={i}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className={`cook-step ${isDone ? 'done' : ''} ${i === current ? 'current' : ''}`}
              >
                <button className="cook-step-main" onClick={() => toggleStep(i)} aria-pressed={isDone}>
                  <span className="cook-check" aria-hidden="true">
                    {isDone ? '✓' : i + 1}
                  </span>
                  <span className="cook-step-text">{step}</span>
                </button>
                {durations[i].length > 0 && !isDone && (
                  <div className="step-timers">
                    {durations[i].map((d, k) => (
                      <button key={k} className="timer-chip" onClick={() => start(`שלב ${i + 1} · ${d.text}`, d.seconds)}>
                        ⏱️ טיימר {d.text}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
          {allDone && (
            <li className="cook-finished">
              <div className="big">🎉</div>
              <h2>בתאבון!</h2>
              <p>עוד מתכון מושלם יצא מהמטבח של אמא ❤️</p>
              <button className="btn btn-ghost" onClick={() => setDone([])}>
                להתחיל מחדש
              </button>
            </li>
          )}
        </ol>
      )}

      {timers.length > 0 && (
        <div className="timer-dock">
          {timers.map((t) => {
            const left = remainingSeconds(t, now);
            const paused = t.pausedRemaining !== null;
            return (
              <div key={t.id} className={`timer ${t.ringing ? 'ringing' : ''} ${paused ? 'paused' : ''}`}>
                <div className="timer-info">
                  <span className="timer-label">{t.label}</span>
                  <span className="timer-clock">{t.ringing ? '⏰ הזמן נגמר!' : formatClock(left)}</span>
                </div>
                <div className="timer-actions">
                  {t.ringing ? (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => remove(t.id)}>
                        ✓ עצרתי
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => addMinute(t.id)}>
                        +1 דק'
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
      )}

      {showTimerSheet && (
        <div className="sheet-backdrop" onClick={() => setShowTimerSheet(false)}>
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="טיימר חדש">
            <h2>⏱️ טיימר חדש</h2>
            {recipe.cookMinutes > 0 && (
              <button className="btn btn-primary btn-block" onClick={() => startCustom(recipe.cookMinutes, `זמן בישול · ${formatMinutes(recipe.cookMinutes)}`)}>
                🔥 זמן הבישול במתכון – {formatMinutes(recipe.cookMinutes)}
              </button>
            )}
            <div className="quick-grid">
              {QUICK_MINUTES.map((m) => (
                <button key={m} className="preset" onClick={() => startCustom(m)}>
                  {m < 60 ? `${m} דק'` : 'שעה'}
                </button>
              ))}
            </div>
            <form
              className="custom-timer"
              onSubmit={(e) => {
                e.preventDefault();
                startCustom(Number(customMinutes));
              }}
            >
              <input
                type="number"
                inputMode="decimal"
                min="0.5"
                step="0.5"
                placeholder="דקות"
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                aria-label="מספר דקות"
              />
              <button className="btn btn-gold" type="submit" disabled={!Number(customMinutes)}>
                הפעלה
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

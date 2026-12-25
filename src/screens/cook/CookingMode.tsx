import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import { detectDurations, formatMinutes } from '../../lib/timers';
import { scaleIngredients } from '../../lib/scale';
import { ingredientsForStep } from '../../lib/stepIngredients';
import type { VoiceCommand } from '../../lib/voice';
import { goBack } from '../../hooks/useHashRoute';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useTimers } from '../../hooks/useTimers';
import { speak, speechRecognitionSupported, speechSynthesisSupported, stopSpeaking, useVoiceCommands } from '../../hooks/useVoice';
import IngredientList from '../../components/IngredientList';
import ServingsControl from '../../components/ServingsControl';
import { useToast } from '../../components/Toast';
import Sheet from '../../components/Sheet';
import { petalPop, petalRain } from '../../lib/celebrate';
import Bloom from '../../components/Bloom';
import './cook.css';
import RecipeImage from '../../components/RecipeImage';
import { PROFILE } from '../../data/profile';
import { hebrewDateLabel } from '../../lib/hebcal';
import { cookedMilestone } from '../../lib/milestones';

interface Props {
  recipe: Recipe;
  servings: number;
  onServingsChange: (n: number) => void;
  onCooked: () => void;
  /** כמה ארוחות בושלו עד עכשיו (מכל הספר) – בשביל חגיגות של אבני דרך */
  cookedTotal?: number;
}

const QUICK_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];
type View = 'focus' | 'list';
const VIEW_KEY = 'mk:cookView';
const TIP_KEY = 'mk:cookTipSeen';

export default function CookingMode({ recipe, servings, onServingsChange, onCooked, cookedTotal = 0 }: Props) {
  const toast = useToast();
  const { supported: wakeSupported, locked } = useWakeLock(true);
  const { start, stopRinging, timers } = useTimers();
  const [tab, setTab] = useState<'steps' | 'ingredients'>('steps');
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) as View) || 'focus');
  const [showTip, setShowTip] = useState(() => !localStorage.getItem(TIP_KEY));
  const [showTimerSheet, setShowTimerSheet] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');
  const [voiceOn, setVoiceOn] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [logged, setLogged] = useState(false);

  const progressKey = `mk:progress:${recipe.id}`;
  const [done, setDone] = useState<number[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(progressKey) || '[]');
    } catch {
      return [];
    }
  });
  const firstOpen = recipe.steps.findIndex((_, i) => !done.includes(i));
  const [index, setIndex] = useState(firstOpen === -1 ? 0 : firstOpen);
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => sessionStorage.setItem(progressKey, JSON.stringify(done)), [progressKey, done]);
  useEffect(() => localStorage.setItem(VIEW_KEY, view), [view]);
  useEffect(() => () => stopSpeaking(), []);

  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const scaled = useMemo(() => scaleIngredients(recipe.ingredients, factor), [recipe.ingredients, factor]);
  const durations = useMemo(() => recipe.steps.map((s) => detectDurations(s)), [recipe.steps]);
  const stepIngredients = useMemo(() => recipe.steps.map((s) => ingredientsForStep(s, scaled)), [recipe.steps, scaled]);
  const total = recipe.steps.length;
  const allDone = total > 0 && done.length >= total;
  const finished = view === 'focus' && index >= total;

  const startTimer = useCallback(
    (label: string, seconds: number) => {
      start(label, seconds, recipe.id);
      toast(`⏱️ הטיימר הופעל – ${label}`);
    },
    [start, recipe.id, toast],
  );

  const readStep = useCallback(
    (i: number) => {
      if (i >= total) speak('סיימנו! בתאבון!');
      else speak(`שלב ${i + 1}. ${recipe.steps[i]}`);
    },
    [recipe.steps, total],
  );

  // כיוון המעבר בין שלבים – בשביל "דפדוף" מהצד הנכון (ב-RTL קדימה נכנס משמאל)
  const [stepDir, setStepDir] = useState<'next' | 'prev'>('next');
  const goTo = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(total, i));
      setStepDir(next >= index ? 'next' : 'prev');
      setIndex(next);
      if (readAloud || voiceOn) readStep(next);
    },
    [total, readAloud, voiceOn, readStep, index],
  );

  const completeAndNext = useCallback(() => {
    if (index < total) setDone((d) => (d.includes(index) ? d : [...d, index]));
    goTo(index + 1);
  }, [index, total, goTo]);

  const toggleStep = (i: number) => {
    const wasDone = done.includes(i);
    const next = wasDone ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    if (!wasDone) {
      const nextIdx = recipe.steps.findIndex((_, j) => !next.includes(j));
      if (nextIdx >= 0) window.setTimeout(() => stepRefs.current[nextIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    }
  };

  const onVoice = useCallback(
    (cmd: VoiceCommand) => {
      switch (cmd) {
        case 'next':
          completeAndNext();
          break;
        case 'prev':
          goTo(index - 1);
          break;
        case 'repeat':
          readStep(index);
          break;
        case 'timer': {
          const d = durations[index]?.[0];
          if (d) startTimer(`שלב ${index + 1} · ${d.text}`, d.seconds);
          else speak('אין זמן בשלב הזה');
          break;
        }
        case 'stop':
          stopRinging();
          stopSpeaking();
          break;
        case 'ingredients':
          setTab('ingredients');
          break;
        case 'steps':
          setTab('steps');
          break;
      }
    },
    [completeAndNext, goTo, index, readStep, durations, startTimer, stopRinging],
  );
  const voice = useVoiceCommands(voiceOn, onVoice);
  useEffect(() => {
    if (voice.error) {
      toast(voice.error);
      setVoiceOn(false);
    }
  }, [voice.error, toast]);

  // מקלדת (טאבלט/מחשב): חצים. ב-RTL החץ שמאלה = הבא
  useEffect(() => {
    if (view !== 'focus' || tab !== 'steps') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowLeft' || e.key === ' ') completeAndNext();
      if (e.key === 'ArrowRight') goTo(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, tab, completeAndNext, goTo, index]);

  // החלקה: ב-RTL החלקת אצבע ימינה מביאה את השלב הבא (כמו דפדוף בספר עברי)
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx > 0) completeAndNext();
    else goTo(index - 1);
  };

  const startCustom = (minutes: number, label = `טיימר ${minutes} דק'`) => {
    if (minutes > 0) startTimer(label, Math.round(minutes * 60));
    setShowTimerSheet(false);
    setCustomMinutes('');
  };

  const markCooked = () => {
    if (logged) return;
    onCooked();
    setLogged(true);
    // "תקציב" חגיגות: גשם עלי כותרת רק באבני דרך נדירות; בכל בישול אחר – פריחה קטנה ושקטה
    const milestone = cookedMilestone(cookedTotal + 1);
    if (milestone) {
      petalRain({ count: 32 });
      toast(milestone);
    } else {
      petalPop(window.innerWidth / 2, window.innerHeight / 2);
      toast('נרשם ביומן הבישולים ❤️');
    }
  };



  const dismissTip = () => {
    localStorage.setItem(TIP_KEY, '1');
    setShowTip(false);
  };

  const canVoice = speechRecognitionSupported();
  const canSpeak = speechSynthesisSupported();

  const finishedCard = (
    <div className="cook-finished">
      {/* רגע השיא: המנה על צלחת, והפרח "נחתם" עליה עם התאריך העברי של היום */}
      <div className="finale-plate" aria-hidden="true">
        <RecipeImage recipe={recipe} className="finale-img" />
        <Bloom size={66} className="finale-seal" />
      </div>
      <h2>בתאבון, {PROFILE.name}!</h2>
      <p className="finale-date">{hebrewDateLabel(new Date())} · עוד מתכון שיצא מהמטבח שלך</p>
      {view === 'focus' && (
        <button className="link-btn" onClick={() => goTo(total - 1)}>
          → חזרה לשלב האחרון
        </button>
      )}
      <button className="btn btn-primary btn-xl" onClick={markCooked} disabled={logged}>
        {logged ? '✓ נרשם ביומן' : '👩‍🍳 בישלתי את זה היום!'}
      </button>
      <button
        className="btn btn-ghost"
        onClick={() => {
          setDone([]);
          setIndex(0);
          setLogged(false);
        }}
      >
        להתחיל מחדש
      </button>
    </div>
  );

  return (
    <div className="cook">
      <header className="cook-header">
        <button className="btn btn-ghost btn-sm" onClick={() => goBack(`/recipe/${encodeURIComponent(recipe.id)}`)}>
          ✕ סיום
        </button>
        <div className="cook-title">
          <h1>{recipe.title}</h1>
          <span className={`wake ${locked ? 'on' : ''}`}>
            {locked ? '💡 המסך יישאר דלוק' : wakeSupported ? 'מפעילה מסך דלוק…' : '⚠️ המסך עלול לכבות'}
          </span>
        </div>
        <button className="btn btn-gold btn-sm" onClick={() => setShowTimerSheet(true)}>
          ⏱️ טיימר
        </button>
      </header>

      <div className="progress" aria-label={`התקדמות: ${done.length} מתוך ${total} שלבים`}>
        <div className="progress-fill" style={{ width: `${total ? (done.length / total) * 100 : 0}%` }} />
      </div>

      <div className="cook-toolbar">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'steps'} className={tab === 'steps' ? 'active' : ''} onClick={() => setTab('steps')}>
            👣 שלבים
          </button>
          <button role="tab" aria-selected={tab === 'ingredients'} className={tab === 'ingredients' ? 'active' : ''} onClick={() => setTab('ingredients')}>
            🧺 מצרכים
          </button>
        </div>
        <div className="cook-tools">
          {tab === 'steps' && (
            <button className="tool-btn" onClick={() => setView(view === 'focus' ? 'list' : 'focus')} aria-label="החלפת תצוגה">
              {view === 'focus' ? '☰ כל השלבים' : '🔍 שלב-שלב'}
            </button>
          )}
          {canSpeak && (
            <button
              className={`tool-btn ${readAloud ? 'on' : ''}`}
              aria-pressed={readAloud}
              onClick={() => {
                const next = !readAloud;
                setReadAloud(next);
                if (next) readStep(index);
                else stopSpeaking();
              }}
            >
              🔊 הקראה
            </button>
          )}
          {canVoice && (
            <button
              className={`tool-btn ${voiceOn ? 'on' : ''}`}
              aria-pressed={voiceOn}
              onClick={() => {
                const next = !voiceOn;
                setVoiceOn(next);
                if (next) {
                  setView('focus');
                  toast('אומרים "הבא", "הקודם", "שוב" או "טיימר" 🎙️');
                }
              }}
            >
              🎙️ {voiceOn ? (voice.listening ? 'מקשיבה…' : 'רגע…') : 'שליטה קולית'}
            </button>
          )}
        </div>
      </div>

      {showTip && tab === 'steps' && view === 'focus' && (
        <div className="cook-tip" role="note">
          <span>
            👆 מחליקים את המסך או לוחצים <strong>"הבא"</strong> כדי להתקדם.
            {canVoice && ' הידיים מלוכלכות? מפעילים 🎙️ ואומרים "הבא".'}
          </span>
          <button className="mini-btn dark" onClick={dismissTip} aria-label="הבנתי">
            ✓
          </button>
        </div>
      )}

      {tab === 'ingredients' ? (
        <div className="cook-body">
          <ServingsControl base={recipe.servings} value={servings} onChange={onServingsChange} />
          <IngredientList ingredients={recipe.ingredients} factor={factor} large />
        </div>
      ) : view === 'focus' ? (
        <div className="focus" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          {finished ? (
            finishedCard
          ) : (
            <>
              <div className="focus-count">
                שלב <strong>{index + 1}</strong> מתוך {total}
              </div>
              <div className="dots" aria-hidden="true">
                {recipe.steps.map((_, i) => (
                  <button key={i} tabIndex={-1} className={`dot ${i === index ? 'current' : ''} ${done.includes(i) ? 'done' : ''}`} onClick={() => goTo(i)} />
                ))}
              </div>
              <article className={`focus-card step-${stepDir}`} key={index} aria-live="polite">
                <p className="focus-text">{recipe.steps[index]}</p>
                {stepIngredients[index]?.length > 0 && (
                  <div className="step-ings">
                    <span className="step-ings-title">🧺 בשלב הזה:</span>
                    {stepIngredients[index].map((ing) => (
                      <span key={ing} className="step-ing">
                        {ing}
                      </span>
                    ))}
                  </div>
                )}
                {durations[index]?.length > 0 && (
                  <div className="step-timers">
                    {durations[index].map((d, k) => (
                      <button key={k} className="timer-chip" onClick={() => startTimer(`שלב ${index + 1} · ${d.text}`, d.seconds)}>
                        ⏱️ הפעלת טיימר {d.text}
                      </button>
                    ))}
                  </div>
                )}
              </article>
              {voiceOn && voice.heard && <p className="heard">שמעתי: "{voice.heard}"</p>}
            </>
          )}
          {!finished && (
            <div className="focus-nav">
              <button className="btn btn-ghost nav-prev" onClick={() => goTo(index - 1)} disabled={index === 0}>
                → הקודם
              </button>
              <button className="btn btn-primary nav-next" onClick={completeAndNext}>
                {index === total - 1 ? '✓ סיימתי!' : '✓ הבא ←'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <ol className="cook-steps cook-body">
          {recipe.steps.map((step, i) => {
            const isDone = done.includes(i);
            const current = i === recipe.steps.findIndex((_, j) => !done.includes(j));
            return (
              <li
                key={i}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className={`cook-step ${isDone ? 'done' : ''} ${current ? 'current' : ''}`}
              >
                <button className="cook-step-main" onClick={() => toggleStep(i)} aria-pressed={isDone}>
                  <span className="cook-check" aria-hidden="true">
                    {isDone ? '✓' : i + 1}
                  </span>
                  <span className="cook-step-text">{step}</span>
                </button>
                {!isDone && stepIngredients[i].length > 0 && (
                  <div className="step-ings in-list">
                    {stepIngredients[i].map((ing) => (
                      <span key={ing} className="step-ing">
                        {ing}
                      </span>
                    ))}
                  </div>
                )}
                {durations[i].length > 0 && !isDone && (
                  <div className="step-timers in-list">
                    {durations[i].map((d, k) => (
                      <button key={k} className="timer-chip" onClick={() => startTimer(`שלב ${i + 1} · ${d.text}`, d.seconds)}>
                        ⏱️ טיימר {d.text}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
          {allDone && <li className="cook-finished-li">{finishedCard}</li>}
        </ol>
      )}

      {showTimerSheet && (
        <Sheet onClose={() => setShowTimerSheet(false)} title="טיימר חדש">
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
                placeholder="כמה דקות?"
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                aria-label="מספר דקות"
              />
              <button className="btn btn-gold" type="submit" disabled={!Number(customMinutes)}>
                הפעלה
              </button>
            </form>
            {timers.length > 0 && <p className="hint center">הטיימרים ממשיכים לרוץ גם כשיוצאים מהמתכון ⏳</p>}
        </Sheet>
      )}
    </div>
  );
}

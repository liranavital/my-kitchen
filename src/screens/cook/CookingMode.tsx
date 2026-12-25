import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import IngredientList, { IngredientText } from '../../components/IngredientList';
import Sheet from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { backTo } from '../../hooks/useHashRoute';
import { useTimers } from '../../hooks/useTimers';
import { speak, speechRecognitionSupported, speechSynthesisSupported, stopSpeaking, useVoiceCommands } from '../../hooks/useVoice';
import { useWakeLock } from '../../hooks/useWakeLock';
import { clearCookProgress, getCookProgress, setCookProgress } from '../../lib/cookProgress';
import { amountText, clearPortion, forServings, writtenFor } from '../../lib/portions';
import { scaleIngredients, servingsFactor } from '../../lib/scale';
import { hasAmount } from '../../lib/stepAmounts';
import { ingredientsForSteps } from '../../lib/stepIngredients';
import { cookSteps } from '../../lib/steps';
import { forTime } from '../../lib/text';
import { timerAbout } from '../../lib/timerAbout';
import { detectDurations, formatMinutes, type DetectedDuration } from '../../lib/timers';
import type { VoiceCommand } from '../../lib/voice';
import { waitingOf } from '../../lib/waiting';
import CookFinish from './CookFinish';
import TimerSheet from './TimerSheet';
import Words from '../../components/Words';
import './cook.css';

interface Props {
  recipe: Recipe;
  servings: number;
  /** יצאה אחרי שסיימה. בפעם הבאה מתחילים שוב ממספר המנות שבמתכון */
  onDone: () => void;
  /** נקרא כשהגיעו לסוף המתכון */
  onCooked: () => Promise<void>;
  onSaveNotes: (notes: string) => Promise<void>;
  onSavePhoto: (image: string) => Promise<void>;
  /** כמה ארוחות בושלו עד היום מכל הספר, כדי לחגוג מספרים עגולים */
  cookedTotal: number;
}

/** שלב אחד בכל פעם, בטקסט ענק. מתקדמים בכפתור, בהחלקה, או בקול */
export default function CookingMode({ recipe, servings, onDone, onCooked, onSaveNotes, onSavePhoto, cookedTotal }: Props) {
  const toast = useToast();
  const wake = useWakeLock(true);
  const timers = useTimers();
  const steps = useMemo(() => cookSteps(recipe.steps), [recipe.steps]);
  const factor = servingsFactor(recipe.servings, servings);
  const ingredients = useMemo(() => scaleIngredients(recipe.ingredients, factor), [recipe.ingredients, factor]);

  const [index, setIndex] = useState(() => {
    const saved = getCookProgress(recipe.id);
    return saved && saved.step < steps.length ? saved.step : 0;
  });
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [sheet, setSheet] = useState<'ingredients' | 'timer' | null>(null);
  const [readAloud, setReadAloud] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);

  const finished = index >= steps.length;
  const step = steps[index];
  const durations = useMemo(() => (step ? detectDurations(step.text) : []), [step]);
  const perStep = useMemo(() => ingredientsForSteps(steps, ingredients), [steps, ingredients]);
  const needed = perStep[index] ?? [];

  const slow = useMemo(() => waitingOf(recipe.steps).overnight || recipe.cookMinutes >= 5 * 60, [recipe]);
  useEffect(() => {
    if (!finished) return setCookProgress({ recipeId: recipe.id, step: index, servings, slow });
    clearCookProgress(recipe.id);
    clearPortion(recipe.id);
  }, [recipe.id, index, servings, slow, finished]);
  useEffect(() => stopSpeaking, []);
  // רק ביציאה: "חזרה לשלב האחרון" עוד צריך את הכמויות שלפיהן בישלה
  const leaving = useRef(() => {});
  leaving.current = () => finished && onDone();
  useEffect(() => () => leaving.current(), []);

  // טקסט גדול על מסך קטן: המשך השלב היה נחתך בדיוק בסוף שורה, ולא היה סימן שיש עוד
  const page = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!end.current) return setMore(false);
    const watch = new IntersectionObserver(([e]) => setMore(!e.isIntersecting && e.boundingClientRect.top > (e.rootBounds?.top ?? 0)), { root: page.current });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [index, finished]);

  /** לחיצה כפולה מהרגל על "הבא" דילגה על שלב שלם. מיד אחרי מעבר הכפתורים נחים רגע */
  const [resting, setResting] = useState(false);
  useEffect(() => {
    setResting(true);
    const timer = window.setTimeout(() => setResting(false), 350);
    return () => window.clearTimeout(timer);
  }, [index]);

  const read = useCallback((i: number) => speak(i < steps.length ? steps[i].text : 'סיימנו! בתיאבון!'), [steps]);
  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(steps.length, i));
    if (next === index) return;
    setDirection(next > index ? 'next' : 'prev');
    setIndex(next);
    if (readAloud) read(next);
  };

  const timeText = (d: DetectedDuration) => formatMinutes(Math.round(d.seconds / 60)) || d.text;
  /** שני זמנים באותו שלב ("20 דקות, להפוך, ועוד 40") הם שני טיימרים, והשם מבדיל ביניהם */
  const timerName = (d: DetectedDuration) => (durations.length > 1 ? `שלב ${index + 1}, טיימר ${forTime(timeText(d))}` : `שלב ${index + 1}`);
  const startTimer = (seconds: number, label: string, about?: string) => timers.start({ label, seconds, about, detail: recipe.title, recipeId: recipe.id });
  const startStepTimer = (d: DetectedDuration) => startTimer(d.seconds, timerName(d), timerAbout(step.text, d));
  /** לחיצה אחת מקריאה את השלב, וממשיכה להקריא כל שלב חדש. עוד לחיצה מפסיקה */
  const toggleReading = () => {
    setReadAloud(!readAloud);
    if (readAloud) stopSpeaking();
    else read(index);
  };

  const voice = useVoiceCommands(voiceOn, (command: VoiceCommand) => {
    if (command === 'next') goTo(index + 1);
    if (command === 'prev') goTo(index - 1);
    if (command === 'repeat') read(index);
    if (command === 'timer' && durations[0]) startStepTimer(durations[0]);
    if (command === 'ingredients') setSheet('ingredients');
    if (command === 'steps') setSheet(null);
    if (command === 'stop') {
      timers.stopRinging();
      stopSpeaking();
    }
  });
  useEffect(() => {
    if (!voice.error) return;
    toast(voice.error);
    setVoiceOn(false);
  }, [voice.error, toast]);

  // טאבלט עם מקלדת. בעברית מתקדמים שמאלה
  const keys = useRef(goTo);
  keys.current = goTo;
  useEffect(() => {
    if (sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'ArrowLeft') keys.current(index + 1);
      if (e.key === 'ArrowRight') keys.current(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, index]);

  // החלקה כמו דפדוף בספר עברי: ימינה = הדף הבא
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    goTo(index + (dx > 0 ? 1 : -1));
  };

  const leave = () => backTo(`/recipe/${encodeURIComponent(recipe.id)}`);

  if (finished) return <CookFinish recipe={recipe} cookedTotal={cookedTotal} onCooked={onCooked} onSaveNotes={onSaveNotes} onSavePhoto={onSavePhoto} onBack={() => goTo(steps.length - 1)} />;

  return (
    <div className="cook">
      <header className="cook-head">
        <button className="back-btn" onClick={leave}>
          <Icon name="back" size={22} /> יציאה
        </button>
        <p className="cook-count" role="status">
          שלב <strong>{index + 1}</strong> מתוך {steps.length}
          {factor !== 1 && <Words>{` · ${amountText(recipe, servings)}`}</Words>}
        </p>
      </header>
      <div className="cook-progress" aria-hidden="true">
        {steps.map((_, i) => (
          <span key={i} className={i <= index ? 'done' : ''} />
        ))}
      </div>

      {/* key: כל שלב מתחיל מלמעלה, גם אם הקודם נגלל */}
      <div key={index} ref={page} className="cook-step" onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })} onTouchEnd={onTouchEnd}>
        <article className={`turn-${direction}`} aria-live="polite">
          {step.section && <h2>{step.section}</h2>}
          <p className={`cook-text ${step.text.length > 170 ? 'long' : ''}`}>
            <Words>{step.text}</Words>
          </p>
          {factor !== 1 && hasAmount(step.text, recipe.ingredients) && <p className="hint">הכמות שכתובה בשלב הזה היא {writtenFor(recipe)}.</p>}
          {/* הטיימר לפני המצרכים: בשלב ארוך הוא היה נשאר מתחת לקצה המסך */}
          {durations.map((d) => {
            const running = timers.timers.some((t) => t.recipeId === recipe.id && t.label === timerName(d) && !t.ringing);
            return running ? (
              <p key={d.index} className="cook-running">
                <Icon name="check" />
                <span>
                  הטיימר פועל
                  <small>משאירים את הספר פתוח, כדי לשמוע את הצלצול</small>
                </span>
              </p>
            ) : (
              <button key={d.index} className="btn btn-gold btn-xl" onClick={() => startStepTimer(d)}>
                <Icon name="timer" size={28} /> טיימר {forTime(timeText(d))}
              </button>
            );
          })}
          <span ref={end} className="cook-end" />
          {needed.length > 0 && (
            <ul className="cook-needed" aria-label="מה צריך בשלב הזה">
              {needed.map((line, i) => (
                <li key={i}>
                  <IngredientText line={line} />
                </li>
              ))}
            </ul>
          )}
          {index === 0 && <p className="hint">{wake.locked ? 'המסך יישאר דלוק עד הסוף.' : wake.supported ? '' : 'בטלפון הזה המסך עלול לכבות. נגיעה קטנה מדי פעם תשאיר אותו דלוק.'}</p>}
          {voiceOn ? (
            <p className="hint">
              {voice.heard ? `שמעתי: "${voice.heard}"` : 'אני מקשיבה. אפשר לומר "הבא", "הקודם" או "שוב".'}{' '}
              <button className="link-btn" onClick={() => setVoiceOn(false)}>
                להפסיק להקשיב
              </button>
            </p>
          ) : (
            index === 0 &&
            speechRecognitionSupported() && (
              <button className="link-btn" onClick={() => setVoiceOn(true)}>
                הידיים בבצק? אפשר להתקדם בקול
              </button>
            )
          )}
        </article>
      </div>

      <footer className="cook-foot">
        {more && (
          <button className="cook-more" onClick={() => page.current?.scrollBy({ top: page.current.clientHeight * 0.7, behavior: 'smooth' })}>
            יש עוד למטה
          </button>
        )}
        <div className="cook-tools">
          <button onClick={() => setSheet('ingredients')}>
            <Icon name="list" size={24} /> מצרכים
          </button>
          <button onClick={() => setSheet('timer')}>
            <Icon name="timer" size={24} /> טיימר
          </button>
          {speechSynthesisSupported() && (
            <button onClick={toggleReading} aria-pressed={readAloud}>
              <Icon name="speaker" size={24} /> {readAloud ? 'להפסיק' : 'להקריא'}
            </button>
          )}
        </div>
        <div className={`cook-nav ${resting ? 'resting' : ''}`}>
          <button className="btn btn-ghost" onClick={() => goTo(index - 1)} disabled={index === 0}>
            הקודם
          </button>
          <button className="btn btn-primary" onClick={() => goTo(index + 1)}>
            {index === steps.length - 1 ? 'סיימתי!' : 'הבא'}
            {index < steps.length - 1 && <Icon name="chevron" size={28} />}
          </button>
        </div>
      </footer>

      {sheet === 'ingredients' && (
        <Sheet title={recipe.servingsGuessed ? ['מצרכים', amountText(recipe, servings)].filter(Boolean).join(', ') : `מצרכים ${forServings(servings)}`} tall onClose={() => setSheet(null)}>
          <IngredientList recipeId={recipe.id} ingredients={recipe.ingredients} factor={factor} />
        </Sheet>
      )}
      {sheet === 'timer' && (
        <TimerSheet
          stepMinutes={[...new Set(durations.map((d) => Math.round(d.seconds / 60)))].filter((m) => m > 0)}
          onClose={() => setSheet(null)}
          onStart={(minutes) => {
            startTimer(minutes * 60, `טיימר ${forTime(formatMinutes(minutes))}`);
            setSheet(null);
          }}
        />
      )}
    </div>
  );
}

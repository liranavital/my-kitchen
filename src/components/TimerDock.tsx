import { useEffect, useRef, useState } from 'react';
import { navigate, type Route } from '../hooks/useHashRoute';
import { useBook } from '../hooks/useRecipes';
import { useTimers } from '../hooks/useTimers';
import { sceneUrl } from '../lib/art';
import { formatClock, remainingSeconds, timePassed, type KitchenTimer } from '../lib/timers';
import { openLayer } from '../lib/layers';
import type { Recipe } from '../types';
import Icon from './Icon';
import Portal from './Portal';
import RecipeImage from './RecipeImage';
import Sheet from './Sheet';
import Words from './Words';
import { useToast } from './Toast';
import './timers.css';

const cookPath = (id: string) => `/recipe/${encodeURIComponent(id)}/cook`;

/** הטיימרים שרצים, בתחתית כל מסך. לחיצה על טיימר פותחת את מה שאפשר לעשות איתו */
export default function TimerDock({ route }: { route: Route }) {
  const { timers, now, togglePause, addMinutes, remove, putBack, stopRinging } = useTimers();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const ringing = timers.filter((t) => t.ringing);
  const running = timers.filter((t) => !t.ringing);
  const open = running.find((t) => t.id === openId);
  // הרשימה הייתה פתוחה כשהכול צלצל: בלי זה היא הייתה קופצת עם הטיימר הבא
  const none = running.length === 0;
  useEffect(() => {
    if (none) setListOpen(false);
  }, [none]);
  // בזמן הבישול הטקסט של השלב חשוב יותר: רואים את הטיימר שיצלצל ראשון, והשאר בלחיצה
  const next = running.reduce<KitchenTimer | undefined>((first, t) => (!first || (t.pausedRemaining === null && (first.pausedRemaining !== null || t.endAt < first.endAt)) ? t : first), undefined);
  const others = route.name === 'cook' ? running.length - 1 : 0;
  const timerRow = (t: KitchenTimer, onClick: () => void, note?: string) => (
    <button key={t.id} className="timer" onClick={onClick}>
      <Icon name="timer" size={26} />
      <span className="timer-name">
        {/* קודם שם המאכל: כשיש שני סירים על האש, "שלב 3" לא אומר לה איזה מהם */}
        <strong>{t.detail ?? t.label}</strong>
        {(note || t.detail) && <small>{note ?? t.label}</small>}
      </span>
      <span className="timer-clock">
        {formatClock(remainingSeconds(t, now))}
        {t.pausedRemaining !== null && <small>בהפסקה</small>}
      </span>
    </button>
  );
  const isOpenNow = (id: string) => route.name === 'cook' && route.id === id;
  const { recipes } = useBook();
  /** המתכונים שמצלצלים. כשיש שניים, צלחת אחת הייתה מטעה */
  const dishes = new Set(ringing.map((t) => t.recipeId));
  /** המתכון שמצלצל, אם היא עכשיו במסך אחר */
  const backTo = ringing.map((t) => t.recipeId).find((id) => id && !isOpenNow(id));

  // מפנים מקום בתחתית המסך לפי הגובה האמיתי, גם עם כמה טיימרים וטקסט גדול
  const dock = useRef<HTMLDivElement>(null);
  const showing = running.length > 0;
  useEffect(() => {
    const el = dock.current;
    const root = document.documentElement.style;
    if (!el) return root.setProperty('--dock-h', '0px');
    const measure = () => root.setProperty('--dock-h', `${el.offsetHeight + 10}px`);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => {
      watch.disconnect();
      root.setProperty('--dock-h', '0px');
    };
  }, [showing]);

  return (
    <>
      {running.length > 0 && (
        <div className="timer-dock no-print" role="region" aria-label="טיימרים" ref={dock}>
          {next && others > 0 ? timerRow(next, () => setListOpen(true), others === 1 ? 'ועוד טיימר אחד' : `ועוד ${others} טיימרים`) : running.map((t) => timerRow(t, () => setOpenId(t.id)))}
        </div>
      )}

      {listOpen && running.length > 0 && (
        <Sheet title="הטיימרים שלי" onClose={() => setListOpen(false)}>
          <div className="timer-list">
            {running.map((t) =>
              timerRow(t, () => {
                setListOpen(false);
                setOpenId(t.id);
              }),
            )}
          </div>
        </Sheet>
      )}

      {open && (
        <Sheet title={open.detail ?? 'טיימר'} onClose={() => setOpenId(null)}>
          {open.about && <p className="hint center">{open.about}</p>}
          <p className="timer-big">{formatClock(remainingSeconds(open, now))}</p>
          <div className="timer-more">
            <button className="btn btn-ghost" onClick={() => addMinutes(open.id, 1)}>
              עוד דקה
            </button>
            <button className="btn btn-ghost" onClick={() => addMinutes(open.id, 5)}>
              עוד 5 דקות
            </button>
          </div>
          <button className="btn btn-block" onClick={() => togglePause(open.id)}>
            {open.pausedRemaining !== null ? 'להמשיך את הטיימר' : 'לעצור לרגע'}
          </button>
          {open.recipeId && !isOpenNow(open.recipeId) && (
            <button
              className="btn btn-block"
              onClick={() => {
                setOpenId(null);
                navigate(cookPath(open.recipeId!));
              }}
            >
              {route.name === 'cook' ? 'לעבור לבישול הזה' : 'לחזור לבישול'}
            </button>
          )}
          <button
            className="btn btn-block"
            onClick={() => {
              setOpenId(null);
              remove(open.id);
              toast('הטיימר נעצר', { label: 'להחזיר', onClick: () => putBack(open) });
            }}
          >
            לא צריך יותר את הטיימר
          </button>
        </Sheet>
      )}

      {ringing.length > 0 && (
        <TimeIsUp
          timers={ringing}
          dish={dishes.size === 1 ? recipes?.find((r) => dishes.has(r.id)) : undefined}
          onStop={stopRinging}
          // היא באמצע מתכון אחר: "לחזור לבישול" נשמע כמו להישאר בו
          backLabel={(route.name === 'cook' && ringing.find((t) => t.recipeId === backTo)?.detail) || undefined}
          onMore={() => ringing.forEach((t) => addMinutes(t.id, 2))}
          onBack={
            backTo
              ? () => {
                  stopRinging();
                  navigate(cookPath(backTo));
                }
              : undefined
          }
        />
      )}
    </>
  );
}

/** באייפון אין רטט לאתרים, לכן ההתראה ממלאת את כל המסך ואי אפשר לפספס אותה */
function TimeIsUp({ timers, dish, backLabel, onStop, onMore, onBack }: { timers: KitchenTimer[]; dish?: Recipe; backLabel?: string; onStop: () => void; onMore: () => void; onBack?: () => void }) {
  const stop = useRef<HTMLButtonElement>(null);
  const latest = useRef(onStop);
  latest.current = onStop;
  // חזרה של הטלפון עוצרת את הצלצול. בלי זה המסך שמאחור היה מתחלף, והצלצול ממשיך
  useEffect(
    () =>
      openLayer(
        () => {
          latest.current();
          return true;
        },
        { top: true },
      ),
    [],
  );
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // ההתראה מכסה את הכול, ולכן גם המקלדת וקורא המסך לא מגיעים למה שמאחוריה
    const behind = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.inert && !el.contains(stop.current));
    behind.forEach((el) => (el.inert = true));
    stop.current?.focus();
    return () => {
      behind.forEach((el) => (el.inert = false));
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  // הזמן ממשיך להיספר, כדי שתדעי כמה דקות עברו אם לא היית ליד הטלפון
  const late = (t: KitchenTimer) => {
    const minutes = Math.floor((Date.now() - t.endAt) / 60_000);
    return minutes < 1 ? '' : minutes === 1 ? 'לפני דקה' : `לפני ${minutes} דקות`;
  };
  return (
    <Portal>
      <div className="timer-alert" role="alertdialog" aria-modal="true" aria-label="הזמן נגמר">
        <div className="timer-alert-card">
          {/* חדשות טובות: האוכל מוכן. סימן של שעון על אדום נראה כמו תקלה */}
          {dish ? (
            <div className="plate" aria-hidden="true">
              <RecipeImage recipe={dish} />
            </div>
          ) : (
            <img className="scene" src={sceneUrl('pot')} alt="" />
          )}
          <h2>הזמן נגמר!</h2>
          {timers.map((t) => (
            <p key={t.id}>
              {/* מה שהיה כתוב בשלב כבר נגמר. בשורה הראשונה "מכניסים לתנור" נשמע כמו הוראה חדשה */}
              <strong>{t.detail ?? t.label}</strong>
              {timePassed(t.total)}
              {/* "עברו 20 דקות" ומתחתיו "טיימר ל-20 דקות" זה אותו דבר פעמיים */}
              {t.detail && (t.about || !t.label.startsWith('טיימר')) && (
                <small>
                  <Words>{t.about ? `${t.label.split(',')[0]}: ${t.about}` : t.label}</Words>
                </small>
              )}
              {late(t) && <small>{late(t)}</small>}
            </p>
          ))}
          <button ref={stop} className="btn btn-light btn-xl" onClick={onStop}>
            לעצור את הצלצול
          </button>
          {onBack && (
            <button className="btn btn-glass btn-block" onClick={onBack}>
              {backLabel ? `לעבור אל ${backLabel}` : 'לחזור לבישול'}
            </button>
          )}
          <button className="btn btn-glass btn-block" onClick={onMore}>
            עוד 2 דקות
          </button>
        </div>
      </div>
    </Portal>
  );
}

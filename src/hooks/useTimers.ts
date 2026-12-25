import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ringsAt } from '../lib/ringing';
import { formatClock, remainingSeconds, reviveTimers, type KitchenTimer } from '../lib/timers';
import { useWakeLock } from './useWakeLock';

const STORAGE_KEY = 'mk:timers';

let audioCtx: AudioContext | null = null;
type AudioSessionNav = Navigator & { audioSession?: { type: string } };

/**
 * באייפון (iOS 17+): במצב 'playback' הצלצול נשמע גם כשמתג השקט דלוק – אבל הוא גם עוצר מוזיקה
 * שמתנגנת באפליקציה אחרת. לכן עוברים ל-'playback' רק בזמן הצלצול עצמו, וחוזרים ל-'auto' אחריו.
 */
function setAudioSession(type: 'playback' | 'auto') {
  try {
    const session = (navigator as AudioSessionNav).audioSession;
    if (session) session.type = type;
  } catch {
    /* דפדפן בלי audioSession */
  }
}

/** חייב להיקרא מתוך לחיצה של המשתמשת כדי שהצליל יעבוד גם באייפון */
function unlockAudio() {
  if (audioCtx?.state === 'running') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx && Ctx) audioCtx = new Ctx();
    audioCtx?.resume();
  } catch {
    /* אין צליל – לפחות רטט והודעה על המסך */
  }
}

function chime() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  [880, 1175, 1568].forEach((freq, i) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const t = now + i * 0.18;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

function savedTimers(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function useTimersState() {
  const [timers, setTimers] = useState<KitchenTimer[]>(() => reviveTimers(savedTimers(), Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const timersRef = useRef(timers);
  timersRef.current = timers;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(timers));
    } catch {
      /* הטיימר עדיין רץ, רק לא יחזור אם האפליקציה תיסגר */
    }
  }, [timers]);
  // כשהמסך כבוי הטלפון מרדים את האפליקציה, והצלצול לא יישמע בזמן
  useWakeLock(timers.some((t) => t.pausedRemaining === null));

  // שעון פנימי + בדיקה אם טיימר הסתיים
  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      const finished = timersRef.current.filter((x) => !x.ringing && x.pausedRemaining === null && x.endAt <= t);
      if (finished.length) {
        setTimers((list) => list.map((x) => (finished.some((f) => f.id === x.id) ? { ...x, ringing: true } : x)));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timers.length]);

  // האפליקציה נסגרה ונפתחה באמצע טיימר: הטלפון ירשה צליל רק אחרי נגיעה, אז כל נגיעה במסך מכינה אותו
  const waiting = timers.length > 0;
  useEffect(() => {
    if (!waiting) return;
    window.addEventListener('pointerup', unlockAudio);
    return () => window.removeEventListener('pointerup', unlockAudio);
  }, [waiting]);

  // כל טיימר שנגמר מתחיל צלצול חדש, גם אם קודם צלצל אחר ואף אחת לא הייתה ליד הטלפון
  const ringing = timers
    .filter((t) => t.ringing)
    .map((t) => t.id)
    .join();
  useEffect(() => {
    if (!ringing) return;
    setAudioSession('playback');
    audioCtx?.resume().catch(() => undefined);
    const since = Date.now();
    const ring = () => {
      if (!ringsAt(Date.now() - since)) return;
      chime();
      navigator.vibrate?.([300, 150, 300]);
    };
    ring();
    const id = window.setInterval(ring, 1600);
    return () => {
      window.clearInterval(id);
      setAudioSession('auto');
    };
  }, [ringing]);

  const start = useCallback(({ seconds, ...about }: { label: string; seconds: number; detail?: string; about?: string; recipeId?: string }) => {
    unlockAudio();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setTimers((list) => [...list, { ...about, id, total: seconds, endAt: Date.now() + seconds * 1000, pausedRemaining: null, ringing: false }]);
    setNow(Date.now());
  }, []);

  const togglePause = useCallback((id: string) => {
    unlockAudio();
    setTimers((list) =>
      list.map((t) =>
        t.id !== id
          ? t
          : t.pausedRemaining !== null
            ? { ...t, endAt: Date.now() + t.pausedRemaining * 1000, pausedRemaining: null }
            : { ...t, pausedRemaining: Math.max(0, (t.endAt - Date.now()) / 1000) },
      ),
    );
  }, []);

  const addMinutes = useCallback((id: string, minutes: number) => {
    const more = minutes * 60;
    setTimers((list) =>
      list.map((t) =>
        t.id !== id
          ? t
          : t.pausedRemaining !== null
            ? { ...t, pausedRemaining: t.pausedRemaining + more, total: t.total + more }
            : { ...t, endAt: Math.max(t.endAt, Date.now()) + more * 1000, total: t.total + more, ringing: false },
      ),
    );
  }, []);

  const remove = useCallback((id: string) => setTimers((list) => list.filter((t) => t.id !== id)), []);
  /** נעצר בטעות? הוא חוזר עם הזמן שעבר בינתיים, כי הסיר לא הפסיק להתבשל */
  const putBack = useCallback((timer: KitchenTimer) => setTimers((list) => (list.some((t) => t.id === timer.id) ? list : [...list, timer])), []);
  const stopRinging = useCallback(() => setTimers((list) => list.filter((t) => !t.ringing)), []);

  // הזמן שנותר מופיע גם בכותרת הלשונית
  useEffect(() => {
    const base = 'המטבח של אמא';
    const running = timers.filter((t) => t.pausedRemaining === null && !t.ringing);
    if (timers.some((t) => t.ringing)) document.title = `⏰ הזמן נגמר! · ${base}`;
    else if (running.length) {
      const next = Math.min(...running.map((t) => remainingSeconds(t, now)));
      document.title = `⏱️ ${formatClock(next)} · ${base}`;
    } else document.title = base;
  }, [timers, now]);

  return { timers, now, start, togglePause, addMinutes, remove, putBack, stopRinging };
}

export type TimersApi = ReturnType<typeof useTimersState>;
const TimersContext = createContext<TimersApi | null>(null);

/** הטיימרים חיים ברמת האפליקציה: ממשיכים לרוץ ולהיראות גם כשעוברים מסך */
export function TimersProvider({ children }: { children: ReactNode }) {
  const api = useTimersState();
  return createElement(TimersContext.Provider, { value: api }, children);
}

export function useTimers(): TimersApi {
  const ctx = useContext(TimersContext);
  if (!ctx) throw new Error('useTimers must be used inside TimersProvider');
  return ctx;
}

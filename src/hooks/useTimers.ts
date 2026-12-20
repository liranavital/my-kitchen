import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatClock } from '../lib/timers';

export interface KitchenTimer {
  id: string;
  label: string;
  total: number; // שניות
  endAt: number; // זמן סיום (ms) כשהטיימר רץ
  pausedRemaining: number | null; // שניות שנותרו כשהטיימר מושהה
  ringing: boolean;
  /** המתכון שממנו הופעל הטיימר – לחיצה על הטיימר חוזרת אליו */
  recipeId?: string;
}

const STORAGE_KEY = 'mk:timers';

let audioCtx: AudioContext | null = null;
/** חייב להיקרא מתוך לחיצה של המשתמשת כדי שהצליל יעבוד גם באייפון */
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

export function unlockAudio() {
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

export function remainingSeconds(t: KitchenTimer, now: number): number {
  if (t.pausedRemaining !== null) return t.pausedRemaining;
  return Math.max(0, (t.endAt - now) / 1000);
}

function useTimersState() {
  const [timers, setTimers] = useState<KitchenTimer[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [now, setNow] = useState(() => Date.now());
  const timersRef = useRef(timers);
  timersRef.current = timers;

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(timers));
  }, [timers]);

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

  // צלצול חוזר כל עוד יש טיימר שמצלצל
  const anyRinging = timers.some((t) => t.ringing);
  useEffect(() => {
    if (!anyRinging) return;
    setAudioSession('playback');
    audioCtx?.resume().catch(() => undefined);
    const ring = () => {
      chime();
      navigator.vibrate?.([300, 150, 300]);
    };
    ring();
    const id = window.setInterval(ring, 1600);
    const stop = window.setTimeout(() => window.clearInterval(id), 90_000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(stop);
      setAudioSession('auto');
    };
  }, [anyRinging]);

  const start = useCallback((label: string, seconds: number, recipeId?: string) => {
    unlockAudio();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setTimers((list) => [...list, { id, label, total: seconds, endAt: Date.now() + seconds * 1000, pausedRemaining: null, ringing: false, recipeId }]);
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

  const addMinute = useCallback((id: string) => {
    setTimers((list) =>
      list.map((t) =>
        t.id !== id
          ? t
          : t.pausedRemaining !== null
            ? { ...t, pausedRemaining: t.pausedRemaining + 60, total: t.total + 60 }
            : { ...t, endAt: Math.max(t.endAt, Date.now()) + 60_000, total: t.total + 60, ringing: false },
      ),
    );
  }, []);

  const remove = useCallback((id: string) => setTimers((list) => list.filter((t) => t.id !== id)), []);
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

  return { timers, now, start, togglePause, addMinute, remove, stopRinging };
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

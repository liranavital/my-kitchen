import { useEffect, useState } from 'react';

/**
 * "עכשיו" שמתעדכן: כל דקה, וגם כשחוזרים לאפליקציה אחרי שהייתה ברקע
 * (כדי שהברכה, השמיים והתאריך העברי לא יישארו של אתמול).
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, intervalMs);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', tick);
    };
  }, [intervalMs]);
  return now;
}

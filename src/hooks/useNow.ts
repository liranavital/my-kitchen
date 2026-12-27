import { useEffect, useMemo, useState } from 'react';

/**
 * "עכשיו" שמתעדכן: כל דקה, וגם כשחוזרים לאפליקציה אחרי שהייתה ברקע
 * (כדי שהברכה, השמיים והתאריך העברי לא יישארו של אתמול).
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 60_000);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', tick);
    };
  }, []);
  return now;
}

/** אותו "עכשיו" עד ש-key מתחלף, כדי שההצעות על המסך לא יתחלפו לה כל דקה */
export function useNowPer(now: Date, key: string): Date {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- הזמן עצמו זז כל דקה, ורק key קובע
  return useMemo(() => now, [key]);
}

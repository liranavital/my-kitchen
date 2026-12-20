import { useEffect, useState } from 'react';

/** מונע כיבוי מסך כל עוד active=true (Screen Wake Lock API). מחזיר האם הנעילה פעילה. */
export function useWakeLock(active: boolean): { supported: boolean; locked: boolean } {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!active || !supported) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      try {
        if (document.visibilityState !== 'visible') return;
        sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => undefined);
          return;
        }
        setLocked(true);
        sentinel.addEventListener('release', () => setLocked(false));
      } catch {
        setLocked(false);
      }
    };
    // המערכת משחררת את הנעילה כשעוברים אפליקציה – מבקשים שוב כשחוזרים
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) request();
    };

    request();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => undefined);
      setLocked(false);
    };
  }, [active, supported]);

  return { supported, locked };
}

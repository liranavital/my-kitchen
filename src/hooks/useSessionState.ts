import { useEffect, useState } from 'react';

/** ערך שנשאר כשעוברים מסך וחוזרים, ונשכח כשסוגרים את האפליקציה (למשל מה שהוקלד בחיפוש) */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* לא נורא: רק לא ייזכר */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

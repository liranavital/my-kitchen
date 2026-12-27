import { useLayoutEffect, useState } from 'react';

/** ערך שנשאר כשעוברים מסך וחוזרים, ונשכח כשסוגרים את האפליקציה (למשל מה שהוקלד בחיפוש) */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      const saved: unknown = raw ? JSON.parse(raw) : initial;
      // ערך מסוג אחר (מגרסה קודמת, למשל) היה מפיל את כל המסך
      return initial === null || typeof saved === typeof initial ? (saved as T) : initial;
    } catch {
      return initial;
    }
  });
  // לפני שהמסך מצויר: מה שהיא כבר רואה תמיד גם זכור, אפילו אם האפליקציה נטענת מחדש באותו רגע
  useLayoutEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* לא נורא: רק לא ייזכר */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

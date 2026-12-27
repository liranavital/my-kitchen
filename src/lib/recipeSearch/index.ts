import { demoSearch } from './demo';
import type { RecipeSearch } from './types';
import { webSearch } from './web';

export type { FoundRecipe, RecipeSearch } from './types';
export { demoSearch };

/** התשובה של השרת נשמרת עד שסוגרים את האפליקציה. תקלה לא נשמרת, כדי שננסה שוב בפעם הבאה */
let webEnabled: boolean | undefined;

/** איזה חיפוש זמין עכשיו: ברשת אם יש מפתח בשרת ויש אינטרנט, ואחרת הרעיונות שבאפליקציה. בקליטה חלשה לא מחכים לתשובה עד בלי סוף */
export async function pickSearch(timeoutMs = 4_000): Promise<RecipeSearch> {
  if (navigator.onLine === false) return demoSearch;
  if (webEnabled === undefined) {
    try {
      const res = await fetch('/api/search', { signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) webEnabled = ((await res.json()) as { enabled?: boolean }).enabled === true;
    } catch {
      /* אין תשובה: נשארים עם הרעיונות של האפליקציה */
    }
  }
  return webEnabled ? webSearch : demoSearch;
}

/** חיפוש רגיל בגוגל, לכל מה שלא נמצא כאן. היא מעתיקה משם את הקישור וחוזרת */
export const googleUrl = (query: string) => `https://www.google.com/search?q=${encodeURIComponent(`מתכון ${query}`.trim())}`;

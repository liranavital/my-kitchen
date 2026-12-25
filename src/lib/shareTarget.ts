/**
 * באנדרואיד אפשר לשתף דף מכרום ישר לאפליקציה (share_target ב-vite.config.ts).
 * השיתוף מגיע בכתובת הפתיחה, ומסך ההוספה לוקח אותו משם. באייפון זה לא קיים, ושם מעתיקים את הקישור.
 */
const KEY = 'mk:shared';
export const SHARE_PARAMS = { title: 'shareTitle', text: 'shareText', url: 'shareUrl' } as const;

/** הטקסט ששותף מתוך כתובת הפתיחה, או null */
export function sharedText(search: string): string | null {
  const params = new URLSearchParams(search);
  const parts = Object.values(SHARE_PARAMS).map((p) => params.get(p)?.trim() ?? '').filter(Boolean);
  // כרום שם את הקישור בתוך text, ויש אפליקציות ששולחות אותו פעמיים
  return parts.filter((p, i) => !parts.some((other, j) => j !== i && other.includes(p) && (other !== p || j < i))).join('\n') || null;
}

/** כשהטלפון לא נותן לשמור. בלי זה תקלה כאן הייתה משאירה מסך לבן, כי זה קורה לפני הציור הראשון */
let inMemory: string | null = null;

/** לפני שהאפליקציה מצוירת: שומר את מה ששותף, מנקה את הכתובת ועובר למסך ההוספה */
export function receiveShare(): void {
  const text = sharedText(location.search);
  if (!text) return;
  try {
    sessionStorage.setItem(KEY, text);
  } catch {
    inMemory = text;
  }
  history.replaceState(null, '', `${location.pathname}#/add`);
}

/** מחזיר את מה ששותף פעם אחת בלבד */
export function takeShared(): string | null {
  const text = sessionStorage.getItem(KEY) ?? inMemory;
  sessionStorage.removeItem(KEY);
  inMemory = null;
  return text;
}

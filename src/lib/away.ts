/**
 * חלון של הטלפון פתוח מעל הספר: בחירת תמונה, מצלמה או שליחה. הספר מוסתר אז, אבל היא באמצע משהו,
 * וטעינה מחדש הייתה זורקת את מה שהיא בוחרת או שולחת.
 */
let picking = false;
/** כל שליחה פתוחה, ומתי התחילה */
const sharing = new Map<symbol, number>();
/** עד שחלון השליחה עולה היא עוד יכולה לגעת בספר, וזה לא אומר שחזרה */
const SHEET_OPENS_MS = 1500;

export const isAway = () => picking || sharing.size > 0;

/** במקום navigator.share. נקרא מיד בתוך הלחיצה: הטלפון לא מרשה לשתף אחרי המתנה */
export async function share(data: ShareData): Promise<void> {
  const id = Symbol('share');
  sharing.set(id, Date.now());
  try {
    await navigator.share(data);
  } finally {
    sharing.delete(id);
  }
}

const isPicker = ({ target }: Event) => target instanceof HTMLInputElement && target.type === 'file';

/** נקרא פעם אחת בפתיחה, ומכיר לבד כל בורר שיש באפליקציה */
export function watchAway(): () => void {
  const listening = new AbortController();
  const on = (name: string, run: (e: Event) => void) => document.addEventListener(name, run, { capture: true, signal: listening.signal });
  on('click', (e) => {
    if (isPicker(e)) picking = true;
  });
  for (const done of ['change', 'cancel'])
    on(done, (e) => {
      if (isPicker(e)) picking = false;
    });
  // אייפון ישן לא מודיע שהיא התחרטה, ויש שיתוף שלא מודיע שנגמר. אם היא שוב נוגעת בספר, היא חזרה
  on('pointerdown', () => {
    picking = false;
    for (const [id, since] of sharing) if (Date.now() - since > SHEET_OPENS_MS) sharing.delete(id);
  });
  return () => listening.abort();
}

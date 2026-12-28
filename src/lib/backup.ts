/**
 * עותק של הספר מחוץ לטלפון: הכול בתוך מסמך אחד, שנשלח ב-WhatsApp, במייל או לדרייב,
 * וחוזר לספר בלי למחוק שום דבר.
 */
import type { Recipe } from '../types';
import { share } from './away';
import { PROFILE } from '../data/profile';
import { timeAgo } from './cooked';
import { getMeta, setMeta } from './db';
import { parseDrafts, type StoredDraft } from './drafts';
import { isIOS } from './install';
import { addsMarks, compareToBook, fromRecord, isHers, isUntouched, type MergeResult } from './storage';
import { sameContent } from './versions';

export { isHers };

/** מה שחוזר מתוך עותק */
export interface CopyContent {
  recipes: Recipe[];
  /** מתכונים שהתחילה ועוד לא שמרה בספר. בעותקים ישנים אין */
  unfinished: StoredDraft[];
}

/** גרסה 1 היא המבנה הישן של מתכון (קטגוריה אחת, secretNotes). normalizeRecipe פותח את שתיהן */
interface BookCopy {
  /** ראשון, כדי שמי שפותח את העותק עצמו יראה קודם כול הסבר ולא קוד */
  'מה זה': string;
  app: 'my-kitchen';
  version: 2;
  exportedAt: string;
  recipes: Recipe[];
  unfinished: StoredDraft[];
}

/** הודעה שאפשר להציג לאמא כמו שהיא */
export class CopyError extends Error {}

const MAX_BYTES = 200 * 1024 * 1024;

export const buildCopy = (recipes: Recipe[], now = Date.now(), unfinished: StoredDraft[] = []): string =>
  JSON.stringify({ 'מה זה': copyLetter(now), app: 'my-kitchen', version: 2, exportedAt: new Date(now).toISOString(), recipes, unfinished } satisfies BookCopy);

const dateOf = (now: number) => new Date(now).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });

/** השם מסביר את עצמו: יש אפליקציות שמעבירות רק את העותק, בלי המילים שלידו */
export const copyName = (now = Date.now()) => `${PROFILE.appTitle} - עותק של הספר ${dateOf(now)}`;

/** מה שנשלח יחד עם העותק. נכתב למי שקיבל אותו, וגם לה בעוד שנה, בטלפון אחר */
export const copyLetter = (now = Date.now(), address = location.origin) =>
  [
    `זה עותק של ספר המתכונים של ${PROFILE.name}, "${PROFILE.appTitle}", מ-${dateOf(now)}. כל המתכונים נמצאים בו. כדאי לשמור את ההודעה הזאת.`,
    '',
    'איך מחזירים את המתכונים לטלפון:',
    '1. שומרים בטלפון את מה שמצורף כאן.',
    `2. פותחים את הספר: ${address}`,
    `3. לוחצים "${RESTORE_BOOK}", ובוחרים את מה ששמרתם.`,
    '',
    'אם הספר כבר פתוח בטלפון, זה נמצא בהגדרות: "להחזיר מתוך עותק".',
  ].join('\n');

/** הכפתור במסך הראשון של טלפון חדש. גם המכתב שמצורף לעותק מפנה אליו */
export const RESTORE_BOOK = 'כבר יש לי ספר. להחזיר אותו';

/** פותח עותק, חדש או ישן. מתכון שמופיע פעמיים נשאר פעם אחת, בגרסה החדשה */
export const parseCopy = (text: string): Recipe[] => openCopy(text).recipes;

export function openCopy(text: string): CopyContent {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new CopyError('זה לא עותק של הספר. אפשר לבחור אחר.');
  }
  const list: unknown = Array.isArray(data) ? data : (data as BookCopy | null)?.recipes;
  if (!Array.isArray(list)) throw new CopyError('זה לא עותק של הספר. אפשר לבחור אחר.');
  const byId = new Map<string, Recipe>();
  for (const raw of list) {
    const r = fromRecord(raw);
    if (r && compareToBook(r, byId.get(r.id)) !== 'kept') byId.set(r.id, r);
  }
  const unfinished = parseDrafts((data as Partial<BookCopy>).unfinished);
  if (byId.size === 0 && unfinished.length === 0) throw new CopyError('לא מצאתי מתכונים בעותק הזה.');
  return { recipes: [...byId.values()], unfinished };
}

export async function readCopy(file: File): Promise<CopyContent> {
  if (file.size > MAX_BYTES) throw new CopyError('זה לא עותק של הספר. אפשר לבחור אחר.');
  return openCopy(await file.text());
}

type SendResult = 'sent' | 'downloaded' | 'cancelled';

/**
 * פותח את חלון השיתוף של הטלפון עם העותק. בלי await לפני השיתוף: הטלפון מרשה אותו רק מיד אחרי הלחיצה.
 * אין שיתוף? העותק יורד לטלפון, וזה לא נרשם כשליחה: אם הטלפון ילך לאיבוד, גם הוא ילך.
 * עותק שחסר בו משהו (whole = false) לא נרשם בכלל, כדי שהתזכורת לשלוח עותק לא תשתתק.
 */
export async function sendCopy(recipes: Recipe[], now = Date.now(), unfinished: StoredDraft[] = [], whole = true): Promise<SendResult> {
  const content = buildCopy(recipes, now, unfinished);
  // כרום באנדרואיד לא מוכן לשתף json, אבל טקסט כן. התוכן זהה
  const files = [new File([content], `${copyName(now)}.json`, { type: 'application/json' }), new File([content], `${copyName(now)}.txt`, { type: 'text/plain' })];
  // באייפון שולחים רק את העותק: יש גרסאות שבהן וואטסאפ מקבל את המילים וזורק את מה שמצורף, והיא הייתה חושבת שהספר נשלח
  const letters: ShareData[] = isIOS() ? [{}] : [{ text: copyLetter(now) }, {}];
  const parcel = letters.flatMap((letter) => files.map((f) => ({ ...letter, files: [f] }))).find((data) => navigator.canShare?.(data));
  let result: SendResult = 'downloaded';
  try {
    if (parcel) {
      await share(parcel);
      result = 'sent';
    }
  } catch (e) {
    if ((e as DOMException).name === 'AbortError') return 'cancelled';
  }
  if (result === 'downloaded') download(files[0]);
  if (whole) await setMeta(result === 'sent' ? 'lastCopyAt' : 'lastDownloadAt', now).catch(() => undefined);
  return result;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// ---- מה אומרים לאמא ----

let known: number | undefined | null = null;
export const lastCopyAt = (): Promise<number | undefined> =>
  getMeta('lastCopyAt')
    .catch(() => undefined)
    .then((at) => (known = at));
/** התשובה הקודמת, בלי לחכות. null: עוד לא שאלנו */
export const knownCopyAt = (): number | undefined | null => known;

/** עותק שירד לטלפון ועוד לא נשלח ממנו, או undefined */
export async function waitingCopyAt(): Promise<number | undefined> {
  const [downloaded = 0, sent = 0] = await Promise.all([getMeta('lastDownloadAt').catch(() => 0), lastCopyAt()]);
  return downloaded > sent ? downloaded : undefined;
}
/** היא שלחה אותו בעצמה, מתוך ההורדות. האפליקציה לא יכולה לראות את זה, ולכן היא מספרת לנו */
export const copyWasSent = (downloadedAt: number): Promise<void> => setMeta('lastCopyAt', downloadedAt);

export const lastCopyText = (at: number | undefined, now = Date.now()): string => (at ? `עותק אחרון: ${timeAgo(at, now)}` : 'עוד לא שלחת עותק');

const DAY = 24 * 60 * 60 * 1000;

/** תזכורת עדינה, או null. רק כשיש מה לאבד: חמישה מתכונים שלה, ושינוי שעוד לא נמצא באף עותק */
export function copyReminder(recipes: Recipe[], lastCopy: number | undefined, now = Date.now()): string | null {
  const hers = recipes.filter(isHers);
  if (hers.length < 5) return null;
  if (!lastCopy) return `יש בספר ${hers.length} מתכונים שלך. כדאי לשלוח עותק, שיהיו שמורים גם מחוץ לטלפון.`;
  if (now - lastCopy < 30 * DAY || !hers.some((r) => r.updatedAt > lastCopy)) return null;
  return 'נוספו לספר דברים חדשים מאז העותק האחרון. כדאי לשלוח עותק חדש.';
}

/** מה יקרה אם נחזיר את העותק, עוד לפני שנוגעים בספר */
export function previewMerge(book: Recipe[], copy: Recipe[]): MergeResult {
  const byId = new Map(book.map((r) => [r.id, r]));
  const result: MergeResult = { added: 0, updated: 0, kept: 0 };
  for (const r of copy) result[compareToBook(r, byId.get(r.id))]++;
  return result;
}

/** טלפון חדש: יש בו רק את מתכוני הפתיחה, כמו שהגיעו */
export const isNewBook = (book: Recipe[]): boolean => book.every(isUntouched);

/** מתכונים שבעותק יש להם גרסה ישנה ושונה. היא אף פעם לא חוזרת מעצמה, אבל היא יכולה לבחור בה */
export function olderVersions(book: Recipe[], copy: Recipe[]): { version: Recipe; now: Recipe }[] {
  const byId = new Map(book.map((r) => [r.id, r]));
  return copy.flatMap((version) => {
    const now = byId.get(version.id);
    if (!now || compareToBook(version, now) !== 'kept' || (isUntouched(version) && isUntouched(now)) || sameContent(version, now)) return [];
    return [{ version, now }];
  });
}

/** יש בעותק לבבות או בישולים שחסרים במתכונים שנשארים כמו שהם */
export const bringsMarks = (book: Recipe[], copy: Recipe[]): boolean => {
  const byId = new Map(book.map((r) => [r.id, r]));
  return copy.some((r) => compareToBook(r, byId.get(r.id)) === 'kept' && addsMarks(r, byId.get(r.id)!));
};

export const recipesCount = (n: number): string => (n === 1 ? 'מתכון אחד' : n === 2 ? 'שני מתכונים' : `${n} מתכונים`);

/** "נוספו 3 מתכונים, 12 כבר היו בספר" */
export function mergeText({ added, updated, kept }: MergeResult): string {
  if (!added && !updated) return 'כל המתכונים מהעותק כבר בספר';
  return [
    added && `${added === 1 ? 'נוסף' : 'נוספו'} ${recipesCount(added)}`,
    updated && (updated === 1 ? 'מתכון אחד התעדכן' : `${updated} התעדכנו`),
    kept && (kept === 1 ? 'אחד כבר היה בספר' : `${kept} כבר היו בספר`),
  ]
    .filter(Boolean)
    .join(', ');
}

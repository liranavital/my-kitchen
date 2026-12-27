/**
 * טיוטות: מתכון שמתחילים לכתוב נשמר מעצמו אחרי כל שינוי, כדי ששיחת טלפון או סגירה
 * של האפליקציה באמצע לא ימחקו כלום. כל דרכי ההוספה יוצרות טיוטה ופותחות אותה בטופס.
 */
import type { Recipe, RecipeDraft } from '../types';
import { ask, extraDb } from './db';
import { draftHasContent, newId, normalizeDraft } from './recipe';
import { makingRoom } from './snapshots';

export interface StoredDraft {
  id: string;
  /** קיים כשזו עריכה של מתכון שכבר בספר. אז draft הוא רק מה שהשתנה (changesFrom) */
  recipeId?: string;
  draft: RecipeDraft;
  updatedAt: number;
}

const STORE = 'drafts';
/** עד גרסה 2.0 הטיוטות נשמרו ב-localStorage, שאין בו מקום לתמונות */
const OLD_KEY = 'mk:drafts';

/** המזהה הקבוע של טיוטת עריכה למתכון קיים */
export const editDraftId = (recipeId: string) => `edit:${recipeId}`;

const isEmpty = (v: unknown) => v === undefined || v === '' || v === 0 || (Array.isArray(v) && v.length === 0);

/**
 * רק מה שהיא שינתה בטופס. עריכה יכולה לחכות שבוע, ובינתיים היא הוסיפה הערה או החזירה עותק:
 * מה שלא נגעה בו נלקח תמיד מהמתכון העדכני, ולא חוזר אחורה.
 */
export function changesFrom(recipe: RecipeDraft, draft: RecipeDraft): RecipeDraft {
  const before = recipe as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(draft).filter(([key, now]) => !(isEmpty(now) && isEmpty(before[key])) && JSON.stringify(now) !== JSON.stringify(before[key])),
  );
}

const worthKeeping = ({ recipeId, draft }: StoredDraft) => (recipeId ? Object.keys(draft).length > 0 : draftHasContent(draft));

/** מה שנכתב ועוד לא הגיע לזיכרון הקבוע. רק הגרסה האחרונה של כל טיוטה */
const waiting = new Map<string, StoredDraft>();
/** טיוטות שנמחקו. שמירה מאוחרת מהטופס (השהיה, סגירת המסך) לא מחזירה אותן, עד שפותחים אותן שוב */
const closed = new Set<string>();

let queue: Promise<unknown> | null = null;

/** הפעולות נכתבות אחת אחרי השנייה, בסדר שבו ביקשו אותן */
function inOrder<T>(job: () => Promise<T>): Promise<T> {
  const done = (queue ?? moveOldDrafts()).then(job, job);
  queue = done.catch(() => undefined);
  return done;
}

async function moveOldDrafts() {
  const saved = localStorage.getItem(OLD_KEY);
  if (!saved) return;
  const old = JSON.parse(saved) as StoredDraft[];
  await extraDb.run(STORE, 'readwrite', async (t) => {
    const store = t.objectStore(STORE);
    for (const d of old) if (!(await ask(store.get(d.id)))) await ask(store.put(d));
  });
  localStorage.removeItem(OLD_KEY);
}

function write(entry: StoredDraft): Promise<void> {
  waiting.set(entry.id, entry);
  return inOrder(async () => {
    const latest = waiting.get(entry.id);
    if (!latest) return; // שמירה קודמת בתור כבר כתבה את הגרסה הזו
    await makingRoom(() =>
      extraDb.run(STORE, 'readwrite', async (t) => {
        const store = t.objectStore(STORE);
        const done: Promise<unknown> = worthKeeping(latest) ? ask(store.put(latest)) : ask(store.delete(latest.id));
        // סוגרים את הפעולה מיד. באייפון, פעולה פתוחה מתבטלת כשהאפליקציה נסגרת, ומה שכתבה היה הולך לאיבוד
        t.commit();
        await done;
      }),
    );
    // אם נכשל, או אם הגיעה בינתיים גרסה חדשה יותר, היא נשארת בהמתנה
    if (waiting.get(entry.id) === latest) waiting.delete(entry.id);
  });
}

/** יוצר טיוטה ומחזיר את המזהה שלה, לפתיחה ב-navigate(`/new/${id}`) */
export async function createDraft(draft: RecipeDraft): Promise<string> {
  const id = newId();
  // גם אם הטלפון לא נתן לכתוב, הטופס ייפתח עם התוכן: הוא עדיין מחכה בזיכרון
  await write({ id, draft, updatedAt: Date.now() }).catch(() => undefined);
  return id;
}

/** שומר את מצב הטופס. טיוטה ריקה נמחקת במקום להישמר */
export async function saveDraft(id: string, draft: RecipeDraft, recipeId?: string): Promise<void> {
  if (closed.has(id)) return;
  await write({ id, recipeId, draft, updatedAt: Date.now() });
}

/** פותח טיוטה לכתיבה */
export function getDraft(id: string): Promise<StoredDraft | null> {
  closed.delete(id);
  return peekDraft(id);
}

/** מה מחכה בטיוטה, בלי לפתוח אותה */
export async function peekDraft(id: string): Promise<StoredDraft | null> {
  const stored = await inOrder(() => extraDb.run(STORE, 'readonly', (t) => ask<StoredDraft | undefined>(t.objectStore(STORE).get(id)))).catch(() => undefined);
  return waiting.get(id) ?? stored ?? null;
}

/** כל הטיוטות, מהחדשה לישנה. נכשל אם אי אפשר לקרוא אותן: מי שמכין עותק חייב לדעת שהן חסרות בו */
export async function readDrafts(): Promise<StoredDraft[]> {
  const all = await inOrder(() => extraDb.run(STORE, 'readonly', (t) => ask<StoredDraft[]>(t.objectStore(STORE).getAll())));
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** בשביל המסכים: בלי טיוטות הספר עדיין עובד */
export const listDrafts = (): Promise<StoredDraft[]> => readDrafts().catch(() => []);

/** מתכונים חדשים שהתחילה לכתוב ועוד לא שמרה בספר */
export const unfinishedRecipes = async (): Promise<StoredDraft[]> => (await listDrafts()).filter((d) => !d.recipeId && draftHasContent(d.draft));

export const draftName = ({ draft }: StoredDraft): string => draft.title?.trim() || draft.ingredients?.[0] || 'מתכון בלי שם';

/** מחזיר טיוטה שהוסרה, בדיוק כמו שהייתה */
export async function restoreDraft(entry: StoredDraft): Promise<void> {
  closed.delete(entry.id);
  await write(entry);
}

// ---- בתוך עותק של הספר ----

/** מתכונים באמצע כתיבה מתוך עותק. כל אחד עובר בשער של המתכונים, ומה שאין בו כלום לא נכנס */
export function parseDrafts(list: unknown): StoredDraft[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((raw: Partial<StoredDraft> | null) => {
    const draft = normalizeDraft(raw?.draft);
    if (!draft) return [];
    const recipeId = typeof raw?.recipeId === 'string' && raw.recipeId ? raw.recipeId : undefined;
    const id = recipeId ? editDraftId(recipeId) : /^[\w-]{1,80}$/.test(String(raw?.id)) ? String(raw?.id) : newId();
    const entry: StoredDraft = { id, recipeId, draft, updatedAt: Number(raw?.updatedAt) || 0 };
    return worthKeeping(entry) ? [entry] : [];
  });
}

/** כל מה שכתוב כאן כבר נמצא במתכון שבספר, כלומר היא סיימה אותו בינתיים */
const isFinished = (d: RecipeDraft, r: Recipe) =>
  d.title?.trim() === r.title &&
  (d.ingredients ?? []).every((l) => r.ingredients.includes(l)) &&
  (d.steps ?? []).every((l) => r.steps.includes(l)) &&
  [d.notes, d.story].every((words) => !words?.trim() || [r.notes, r.story].includes(words.trim())) &&
  (!d.image || d.image === r.image);

/**
 * מה מתוך העותק עוד חסר בטלפון הזה: לא מה שמחכה בו בגרסה חדשה יותר, ולא מה שכבר הפך למתכון.
 * תיקון של מתכון חוזר רק אם המתכון עצמו לא השתנה מאז העותק, אחרת הוא היה מציע לה להחליף עבודה חדשה בישנה.
 */
export function missingDrafts(inCopy: StoredDraft[], onPhone: StoredDraft[], copy: Recipe[], book: Recipe[]): StoredDraft[] {
  const here = new Map(onPhone.map((d) => [d.id, d.updatedAt]));
  const byId = (list: Recipe[], id?: string) => list.find((r) => r.id === id);
  return inCopy.filter((d) => {
    if ((here.get(d.id) ?? -1) >= d.updatedAt) return false;
    if (!d.recipeId) return !book.some((r) => isFinished(d.draft, r));
    const [then, now] = [byId(copy, d.recipeId), byId(book, d.recipeId)];
    return !!then && (!now || now.updatedAt <= then.updatedAt);
  });
}

/** מחיקה שנכשלה לא מדווחת: המתכון כבר בספר, ולכל היותר הטיוטה תופיע שוב */
export async function deleteDraft(id: string): Promise<void> {
  closed.add(id);
  waiting.delete(id);
  await inOrder(() => extraDb.run(STORE, 'readwrite', (t) => ask(t.objectStore(STORE).delete(id)))).catch(() => undefined);
}

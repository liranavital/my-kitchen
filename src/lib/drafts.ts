/**
 * טיוטות: מתכון שמתחילים לכתוב נשמר מעצמו אחרי כל שינוי, כדי ששיחת טלפון או סגירה
 * של האפליקציה באמצע לא ימחקו כלום. כל דרכי ההוספה יוצרות טיוטה ופותחות אותה בטופס.
 */
import type { RecipeDraft } from '../types';
import { ask, extraDb } from './db';
import { draftHasContent, newId } from './recipe';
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
        if (worthKeeping(latest)) await ask(store.put(latest));
        else await ask(store.delete(latest.id));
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
export async function getDraft(id: string): Promise<StoredDraft | null> {
  closed.delete(id);
  const stored = await inOrder(() => extraDb.run(STORE, 'readonly', (t) => ask<StoredDraft | undefined>(t.objectStore(STORE).get(id)))).catch(() => undefined);
  return waiting.get(id) ?? stored ?? null;
}

/** כל הטיוטות, מהחדשה לישנה */
export async function listDrafts(): Promise<StoredDraft[]> {
  const all = await inOrder(() => extraDb.run(STORE, 'readonly', (t) => ask<StoredDraft[]>(t.objectStore(STORE).getAll()))).catch(() => []);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** מתכונים חדשים שהתחילה לכתוב ועוד לא שמרה בספר */
export const unfinishedRecipes = async (): Promise<StoredDraft[]> => (await listDrafts()).filter((d) => !d.recipeId && draftHasContent(d.draft));

export const draftName = ({ draft }: StoredDraft): string => draft.title?.trim() || draft.ingredients?.[0] || 'מתכון בלי שם';

/** מחזיר טיוטה שהוסרה, בדיוק כמו שהייתה */
export async function restoreDraft(entry: StoredDraft): Promise<void> {
  closed.delete(entry.id);
  await write(entry);
}

/** מחיקה שנכשלה לא מדווחת: המתכון כבר בספר, ולכל היותר הטיוטה תופיע שוב */
export async function deleteDraft(id: string): Promise<void> {
  closed.add(id);
  waiting.delete(id);
  await inOrder(() => extraDb.run(STORE, 'readwrite', (t) => ask(t.objectStore(STORE).delete(id)))).catch(() => undefined);
}

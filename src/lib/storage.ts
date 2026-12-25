/**
 * ספר המתכונים בזיכרון של הטלפון (IndexedDB). שלושה כללים:
 * 1. כישלון תמיד נזרק למסך. אין מקום חלופי שקט שאמא לא תראה.
 * 2. מתכון אף פעם לא נמצא באפס מקומות: קודם כותבים ליעד, ורק אחר כך מוחקים מהמקור.
 * 3. גרסה ישנה אף פעם לא דורסת גרסה חדשה.
 */
import type { Recipe } from '../types';
import { STARTER_RECIPES } from '../data/recipes';
import { ask, bookDb, extraDb, getMeta, setMeta } from './db';
import { editDraftId } from './drafts';
import { keepDiary, normalizeRecipe } from './recipe';
import { dropSnapshots } from './snapshots';

const STORE = 'recipes';
export const TRASH_DAYS = 60;

export interface Book {
  recipes: Recipe[];
  /** רשומות שלא הצלחנו לקרוא. הן נשארות במקומן ולא נמחקות */
  damaged: number;
}

export interface MergeResult {
  added: number;
  updated: number;
  /** כבר היו בספר, באותה גרסה או בחדשה יותר */
  kept: number;
}

export interface DeletedRecipe {
  id: string;
  recipe: Recipe;
  deletedAt: number;
}

// ---- קריאה ----

/** רשומה מהמאגר. מתכון עם תוכן אבל בלי שם מקבל שם זמני במקום להיעלם */
const fromRecord = (raw: unknown): Recipe | null => {
  const r = raw as Partial<Recipe> | undefined;
  return normalizeRecipe(raw) ?? (r?.ingredients?.length || r?.steps?.length ? normalizeRecipe({ ...r, title: 'מתכון בלי שם' }) : null);
};

const toBook = (records: unknown[]): Book => {
  const recipes = records.map(fromRecord).filter((r) => r !== null);
  return { recipes, damaged: records.length - recipes.length };
};

export async function readBook(): Promise<Book> {
  try {
    return toBook(await bookDb.run(STORE, 'readonly', (t) => ask<unknown[]>(t.objectStore(STORE).getAll())));
  } catch (e) {
    // רשומה פגומה אחת מכשילה את הקריאה של כולן יחד, ולכן מנסים אחת אחת
    const keys = await bookDb.run(STORE, 'readonly', (t) => ask(t.objectStore(STORE).getAllKeys()));
    const records: unknown[] = [];
    for (const key of keys) records.push(await bookDb.run(STORE, 'readonly', (t) => ask(t.objectStore(STORE).get(key))).catch(() => undefined));
    const book = toBook(records);
    if (book.recipes.length === 0) throw e;
    return book;
  }
}

// ---- פתיחה ----

const SEED_VERSION = 2;
/** הסימונים של הגרסה הקודמת. ממשיכים לכתוב אותם: בלעדיהם היא הייתה דורסת מתכונים ערוכים */
const OLD_SEEDED_KEY = 'my-kitchen:seeded';
const OLD_SEED_VERSION_KEY = 'my-kitchen:seedVersion';
/** לכאן הגרסה הקודמת כתבה מתכונים כשהשמירה נכשלה, ומשם אף אחד לא קרא אותם */
const STRANDED_KEY = 'my-kitchen:recipes';

export async function openBook(now = Date.now()): Promise<Book> {
  // בקשה לדפדפן לא לפנות את המתכונים כשנגמר המקום בטלפון
  navigator.storage?.persist?.().catch(() => undefined);
  await rescueStranded().catch(() => undefined); // לא הצליח? המתכונים נשארים שם לפעם הבאה
  await addStarters(now);
  const book = await readBook();
  void tidyTrash(book.recipes, now).catch(() => undefined);
  return book;
}

async function rescueStranded() {
  const list: unknown = JSON.parse(localStorage.getItem(STRANDED_KEY) ?? '[]');
  if (!Array.isArray(list) || list.length === 0) return;
  await mergeRecipes(list.map(fromRecord).filter((r) => r !== null));
  const unreadable = list.filter((r) => !fromRecord(r));
  if (unreadable.length) localStorage.setItem(STRANDED_KEY, JSON.stringify(unreadable));
  else localStorage.removeItem(STRANDED_KEY);
}

/** מתכוני הדוגמה נכנסים פעם אחת בחיים, ורק לספר ריק. מי שמחקה את כולם לא תקבל אותם שוב */
async function addStarters(now: number) {
  const marked = await getMeta('seedVersion').catch(() => 'unreadable' as const);
  const oldMark = localStorage.getItem(OLD_SEEDED_KEY) ? Number(localStorage.getItem(OLD_SEED_VERSION_KEY) || 1) : undefined;
  const version = typeof marked === 'number' ? marked : oldMark;
  if (version !== SEED_VERSION)
    await bookDb.run(STORE, 'readwrite', async (t) => {
      const store = t.objectStore(STORE);
      if (version) {
        for (const { id } of STARTER_RECIPES) {
          const current = fromRecord(await ask(store.get(id)).catch(() => undefined));
          for (const r of current ? upgradeSeeds([current]) : []) await ask(store.put(r));
        }
      } else if ((await ask(store.count())) === 0) {
        // בלי הסימון אי אפשר לדעת אם ספר ריק הוא חדש, או שהיא רוקנה אותו בעצמה
        if (marked === 'unreadable') throw new Error('cannot tell a new book from an emptied one');
        // updatedAt קטן מאוד: כשמחזירים עותק לטלפון חדש, מה שאמא ערכה תמיד חדש יותר מהדוגמה
        for (const [i, r] of STARTER_RECIPES.entries()) await ask(store.add({ ...r, createdAt: now, updatedAt: STARTER_RECIPES.length - i }));
      }
    });
  localStorage.setItem(OLD_SEEDED_KEY, '1');
  localStorage.setItem(OLD_SEED_VERSION_KEY, String(SEED_VERSION));
  if (marked !== SEED_VERSION) await setMeta('seedVersion', SEED_VERSION).catch(() => undefined);
}

/**
 * מי שקיבלה את מתכוני הדוגמה בגרסה קודמת מקבלת את השדות החדשים (חגים, "של מי", סיפור),
 * רק אם הם עוד ריקים אצלה. שום דבר שהיא שינתה לא נדרס.
 */
export function upgradeSeeds(existing: Recipe[]): Recipe[] {
  const byId = new Map(STARTER_RECIPES.map((r) => [r.id, r]));
  const changed: Recipe[] = [];
  for (const r of existing) {
    const seed = byId.get(r.id);
    if (!seed) continue;
    const next = { ...r, occasions: r.occasions ?? seed.occasions, from: r.from ?? seed.from, story: r.story ?? seed.story };
    if (next.occasions !== r.occasions || next.from !== r.from || next.story !== r.story) changed.push(next);
  }
  return changed;
}

// ---- כתיבה ----

/** שמירה אמיתית. אם הטלפון מלא, מפנים את העותקים האוטומטיים ומנסים שוב */
async function important<T>(job: () => Promise<T>): Promise<T> {
  try {
    return await job();
  } catch (e) {
    if ((e as DOMException | null)?.name !== 'QuotaExceededError') throw e;
    await dropSnapshots();
    return job();
  }
}

/** קורא את הגרסה ששמורה עכשיו ומחליף אותה באותה פעולה, כך ששום דבר לא נכנס באמצע */
const change = (id: string, next: (current: Recipe | null) => Recipe): Promise<Recipe> =>
  important(() =>
    bookDb.run(STORE, 'readwrite', async (t) => {
      const store = t.objectStore(STORE);
      const recipe = next(fromRecord(await ask(store.get(id))));
      await ask(store.put(recipe));
      return recipe;
    }),
  );

/** שמירה של מתכון שלם (חדש, או אחרי עריכה). מחזיר את מה שנשמר בפועל */
export const saveRecipe = (recipe: Recipe): Promise<Recipe> => change(recipe.id, (current) => (current ? keepDiary(recipe, current) : recipe));

/** שינוי קטן (לב, "בישלתי") על הגרסה העדכנית, גם אם זו שעל המסך כבר ישנה */
export const updateRecipe = (id: string, edit: (current: Recipe) => Recipe): Promise<Recipe> =>
  change(id, (current) => {
    if (!current) throw new Error('the recipe is gone');
    return edit(current);
  });

/** מוסיף את מה שחסר ומעדכן רק את מה שחדש יותר. שום דבר לא נמחק */
export async function mergeRecipes(incoming: Recipe[]): Promise<MergeResult> {
  return important(() =>
    bookDb.run(STORE, 'readwrite', async (t) => {
      const store = t.objectStore(STORE);
      const result: MergeResult = { added: 0, updated: 0, kept: 0 };
      for (const r of incoming) {
        // רשומה שאי אפשר לקרוא נחשבת חסרה: העותק הוא הסיכוי היחיד להציל אותה
        const current = fromRecord(await ask(store.get(r.id)).catch(() => undefined));
        const outcome = compareToBook(r, current);
        result[outcome]++;
        if (outcome !== 'kept') await ask(store.put(current ? keepDiary(r, current) : r));
      }
      return result;
    }),
  );
}

/** מה יקרה למתכון מעותק כשיחזור לספר */
export const compareToBook = (r: Recipe, current: Recipe | null | undefined): keyof MergeResult =>
  !current ? 'added' : r.updatedAt > current.updatedAt ? 'updated' : 'kept';

// ---- מחיקה והחזרה ----

/** הגרסה שנמחקה לא נמצאת בספר (או שבספר יש רק גרסה ישנה יותר שחזרה מעותק) */
export const isStillDeleted = (d: DeletedRecipe, book: Recipe[]): boolean =>
  compareToBook(d.recipe, book.find((r) => r.id === d.id)) !== 'kept';

export async function deleteRecipe(id: string): Promise<void> {
  const recipe = await bookDb.run(STORE, 'readonly', (t) => ask(t.objectStore(STORE).get(id)));
  if (!recipe) return; // כבר נמחק בחלון אחר
  await important(() => extraDb.run('trash', 'readwrite', (t) => ask(t.objectStore('trash').put({ id, recipe, deletedAt: Date.now() }))));
  await bookDb.run(STORE, 'readwrite', (t) => ask(t.objectStore(STORE).delete(id)));
}

/** המתכונים שנמחקו, מהאחרון שנמחק */
export async function listDeleted(): Promise<DeletedRecipe[]> {
  const all = await extraDb.run('trash', 'readonly', (t) => ask<DeletedRecipe[]>(t.objectStore('trash').getAll()));
  return all
    .flatMap((d) => {
      const recipe = fromRecord(d.recipe);
      return recipe ? [{ ...d, recipe }] : [];
    })
    .sort((a, b) => b.deletedAt - a.deletedAt);
}

export async function restoreDeleted(id: string): Promise<void> {
  const deleted = (await listDeleted()).find((d) => d.id === id);
  if (!deleted) throw new Error('not in the trash');
  await mergeRecipes([deleted.recipe]);
  // המתכון כבר בספר. אם הניקוי נכשל, הוא ייעשה בפתיחה הבאה
  await extraDb.run('trash', 'readwrite', (t) => ask(t.objectStore('trash').delete(id))).catch(() => undefined);
}

/** מפנה מה שעברו עליו 60 יום, ומה שכבר חזר לספר */
async function tidyTrash(book: Recipe[], now: number) {
  const old = now - TRASH_DAYS * 24 * 60 * 60 * 1000;
  const done = (await listDeleted()).filter((d) => d.deletedAt < old || !isStillDeleted(d, book));
  if (done.length === 0) return;
  await extraDb.run(['trash', 'drafts'], 'readwrite', async (t) => {
    for (const d of done) {
      await ask(t.objectStore('trash').delete(d.id));
      if (d.deletedAt < old) await ask(t.objectStore('drafts').delete(editDraftId(d.id)));
    }
  });
}

// ---- כמה חלונות ----

/** באנדרואיד האפליקציה והדפדפן חולקים את אותו ספר. מי ששינה מודיע, והאחר קורא מחדש */
let channel: BroadcastChannel | null = null;
const books = () => (channel ??= typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('my-kitchen'));

export const announceChange = () => books()?.postMessage('changed');
export function onOtherWindowChange(listener: () => void): () => void {
  const c = books();
  c?.addEventListener('message', listener);
  return () => c?.removeEventListener('message', listener);
}

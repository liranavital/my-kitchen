/**
 * שמירה מקומית מלאה ב-IndexedDB (עובד אופליין), עם נפילה ל-localStorage אם IndexedDB לא זמין.
 */
import type { Recipe } from '../types';
import { STARTER_RECIPES } from '../data/recipes';
import { normalizeRecipe } from './recipe';

const DB_NAME = 'my-kitchen';
const STORE = 'recipes';
const SEEDED_KEY = 'my-kitchen:seeded';
const LS_KEY = 'my-kitchen:recipes';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('no indexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => (dbPromise = null));
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

// ---- localStorage fallback ----
function lsAll(): Recipe[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '[]');
  } catch {
    return [];
  }
}
function lsSave(all: Recipe[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(all));
}

export async function getAllRecipes(): Promise<Recipe[]> {
  try {
    const all = (await tx<unknown[]>('readonly', (s) => s.getAll())) ?? [];
    return all.map((r) => normalizeRecipe(r)).filter((r): r is Recipe => r !== null);
  } catch {
    return lsAll();
  }
}

export async function saveRecipe(recipe: Recipe): Promise<void> {
  try {
    await tx('readwrite', (s) => s.put(recipe));
  } catch {
    const all = lsAll().filter((r) => r.id !== recipe.id);
    lsSave([...all, recipe]);
  }
}

export async function saveRecipes(recipes: Recipe[]): Promise<void> {
  try {
    await tx('readwrite', (s) => {
      recipes.forEach((r) => s.put(r));
    });
  } catch {
    const ids = new Set(recipes.map((r) => r.id));
    lsSave([...lsAll().filter((r) => !ids.has(r.id)), ...recipes]);
  }
}

export async function deleteRecipe(id: string): Promise<void> {
  try {
    await tx('readwrite', (s) => s.delete(id));
  } catch {
    lsSave(lsAll().filter((r) => r.id !== id));
  }
}

/** בפתיחה הראשונה – מכניס את מתכוני הדוגמה, ומבקש מהדפדפן שמירה קבועה */
const SEED_VERSION_KEY = 'my-kitchen:seedVersion';
const SEED_VERSION = 2;

/**
 * מי שקיבלה את מתכוני הדוגמה בגרסה קודמת – מקבלת את השדות החדשים (חגים, "של מי", סיפור),
 * רק אם הם עוד ריקים אצלה. שום דבר שהיא שינתה לא נדרס.
 */
export function upgradeSeeds(existing: Recipe[]): Recipe[] {
  const byId = new Map(STARTER_RECIPES.map((r) => [r.id, r]));
  const changed: Recipe[] = [];
  for (const r of existing) {
    const seed = byId.get(r.id);
    if (!seed) continue;
    const next = { ...r };
    let touched = false;
    if (next.occasions === undefined && seed.occasions) (next.occasions = seed.occasions), (touched = true);
    if (next.from === undefined && seed.from) (next.from = seed.from), (touched = true);
    if (next.story === undefined && seed.story) (next.story = seed.story), (touched = true);
    if (touched) changed.push(next);
  }
  return changed;
}

export async function loadRecipes(): Promise<Recipe[]> {
  if (!localStorage.getItem(SEEDED_KEY)) {
    const now = Date.now();
    await saveRecipes(STARTER_RECIPES.map((r, i) => ({ ...r, createdAt: now - i * 1000, updatedAt: now - i * 1000 })));
    localStorage.setItem(SEEDED_KEY, '1');
    localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
    navigator.storage?.persist?.().catch(() => undefined);
  } else if (Number(localStorage.getItem(SEED_VERSION_KEY) || 1) < SEED_VERSION) {
    const upgraded = upgradeSeeds(await getAllRecipes());
    if (upgraded.length) await saveRecipes(upgraded);
    localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
  }
  return getAllRecipes();
}

// ---- גיבוי ושחזור ----
export interface Backup {
  app: 'my-kitchen';
  version: 1;
  exportedAt: string;
  recipes: Recipe[];
}

export function buildBackup(recipes: Recipe[]): Backup {
  return { app: 'my-kitchen', version: 1, exportedAt: new Date().toISOString(), recipes };
}

export function downloadBackup(recipes: Recipe[]) {
  const blob = new Blob([JSON.stringify(buildBackup(recipes), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `המטבח-של-אמא-גיבוי-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** קורא קובץ גיבוי ומחזיר רשימת מתכונים תקינים */
export function parseBackup(json: string): Recipe[] {
  const data = JSON.parse(json);
  const list: unknown[] = Array.isArray(data) ? data : data?.recipes;
  if (!Array.isArray(list)) throw new Error('הקובץ אינו גיבוי של המטבח של אמא');
  return list.map((r) => normalizeRecipe(r)).filter((r): r is Recipe => r !== null);
}

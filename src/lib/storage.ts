/**
 * שמירה מקומית מלאה ב-IndexedDB (עובד אופליין), עם נפילה ל-localStorage אם IndexedDB לא זמין.
 */
import type { Recipe } from '../types';
import { SEED_RECIPES } from '../data/seed';
import { OCCASIONS } from './hebcal';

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
    return (await tx<Recipe[]>('readonly', (s) => s.getAll())) ?? [];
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
  const byId = new Map(SEED_RECIPES.map((r) => [r.id, r]));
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
    await saveRecipes(SEED_RECIPES.map((r, i) => ({ ...r, createdAt: now - i * 1000, updatedAt: now - i * 1000 })));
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

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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
  const now = Date.now();
  return list
    .filter((r): r is Partial<Recipe> => !!r && typeof r === 'object' && typeof (r as Recipe).title === 'string')
    .map((r) => ({
      id: r.id || newId(),
      title: r.title!,
      category: r.category ?? 'mains',
      prepMinutes: Number(r.prepMinutes) || 0,
      cookMinutes: Number(r.cookMinutes) || 0,
      servings: Number(r.servings) || 4,
      ingredients: Array.isArray(r.ingredients) ? r.ingredients.map(String) : [],
      steps: Array.isArray(r.steps) ? r.steps.map(String) : [],
      secretNotes: r.secretNotes ?? '',
      from: typeof r.from === 'string' ? r.from : undefined,
      story: typeof r.story === 'string' ? r.story : undefined,
      occasions: Array.isArray(r.occasions) ? r.occasions.filter((o) => o in OCCASIONS) : undefined,
      cookedCount: Number(r.cookedCount) || undefined,
      lastCooked: Number(r.lastCooked) || undefined,
      image: r.image,
      emoji: r.emoji,
      favorite: !!r.favorite,
      createdAt: r.createdAt ?? now,
      updatedAt: r.updatedAt ?? now,
    }));
}

/** מקטין ודוחס תמונה לפני שמירה כדי לא למלא את הזיכרון של הטלפון */
export function compressImage(file: File, maxSize = 1200, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('לא הצלחתי לקרוא את התמונה'));
    };
    img.src = url;
  });
}

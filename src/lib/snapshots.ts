/**
 * עותקים אוטומטיים של הספר בתוך הטלפון: לכל היותר אחד ביום, ורק כשמשהו השתנה.
 * זו רשת ביטחון בלבד. היא אף פעם לא עוצרת שמירה אמיתית, ומפנה לה מקום כשאין.
 */
import type { Recipe } from '../types';
import { ask, extraDb } from './db';
import { normalizeRecipe } from './recipe';

interface Snapshot {
  /** "2026-12-25". עותק נוסף באותו יום מחליף את הקודם */
  day: string;
  at: number;
  /** טביעת אצבע של התוכן: אם כלום לא השתנה, לא צריך עוד עותק */
  content: string;
  /** במקום התמונה עצמה: המזהה שלה במחסן images, שבו כל תמונה שמורה פעם אחת */
  recipes: Recipe[];
}

export interface SnapshotInfo {
  day: string;
  at: number;
  count: number;
}

const DAY = 24 * 60 * 60 * 1000;
const RECENT = 7;
const WEEKLY = 2;

/** שבעת העותקים האחרונים, ועוד אחד לכל שבוע בשבועיים שלפניהם */
export function daysToKeep(days: string[]): string[] {
  const newestFirst = [...days].sort().reverse();
  const oldestInWeek = new Map<number, string>();
  for (const day of newestFirst.slice(RECENT)) oldestInWeek.set(Math.floor(Date.parse(day) / (7 * DAY)), day);
  return [...newestFirst.slice(0, RECENT), ...[...oldestInWeek.values()].slice(0, WEEKLY)];
}

export function dayKey(at: number): string {
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

async function fingerprint(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** תמונות משתנות לעיתים רחוקות, ולכן לא מחשבים שוב את אותה תמונה */
const knownImages = new Map<string, { image: string; key: string }>();
async function imageKey(r: Recipe): Promise<string | undefined> {
  if (!r.image) return undefined;
  const known = knownImages.get(r.id);
  if (known?.image === r.image) return known.key;
  const key = await fingerprint(r.image);
  knownImages.set(r.id, { image: r.image, key });
  return key;
}

export async function takeSnapshot(recipes: Recipe[], now = Date.now()): Promise<void> {
  if (recipes.length === 0) return; // עותק של ספר ריק היה רק דוחק החוצה עותק אמיתי
  const pictures = new Map<string, string>();
  const light: Recipe[] = [];
  for (const r of [...recipes].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const key = await imageKey(r);
    if (key) pictures.set(key, r.image!);
    light.push({ ...r, image: key });
  }
  const content = await fingerprint(JSON.stringify(light));

  await extraDb.run(['snapshots', 'images'], 'readwrite', async (t) => {
    const snapshots = t.objectStore('snapshots');
    const images = t.objectStore('images');
    const existing = await ask<Snapshot[]>(snapshots.getAll());
    if (existing.at(-1)?.content === content) return;

    const fresh: Snapshot = { day: dayKey(now), at: now, content, recipes: light };
    const all = [...existing.filter((s) => s.day !== fresh.day), fresh];
    const keep = new Set(daysToKeep(all.map((s) => s.day)));
    for (const s of all) if (!keep.has(s.day)) await ask(snapshots.delete(s.day));
    await ask(snapshots.put(fresh));

    const used = new Set(all.filter((s) => keep.has(s.day)).flatMap((s) => s.recipes.map((r) => r.image)));
    const stored = new Set((await ask(images.getAllKeys())) as string[]);
    for (const key of stored) if (!used.has(key)) await ask(images.delete(key));
    for (const [key, data] of pictures) if (!stored.has(key)) await ask(images.put(data, key));
  });
}

/** העותקים שיש, מהחדש לישן */
export async function listSnapshots(): Promise<SnapshotInfo[]> {
  const all = await extraDb.run('snapshots', 'readonly', (t) => ask<Snapshot[]>(t.objectStore('snapshots').getAll()));
  return all.map(({ day, at, recipes }) => ({ day, at, count: recipes.length })).reverse();
}

/** המתכונים שבעותק אחד, עם התמונות שלהם */
export async function readSnapshot(day: string): Promise<Recipe[]> {
  return extraDb.run(['snapshots', 'images'], 'readonly', async (t) => {
    const snapshot = await ask<Snapshot | undefined>(t.objectStore('snapshots').get(day));
    const recipes: Recipe[] = [];
    for (const r of snapshot?.recipes ?? []) {
      const image = r.image && (await ask(t.objectStore('images').get(r.image)));
      const whole = normalizeRecipe({ ...r, image });
      if (whole) recipes.push(whole);
    }
    return recipes;
  });
}

export const isFull = (e: unknown) => (e as DOMException | null)?.name === 'QuotaExceededError';

/** שמירה של משהו שאמא כתבה. אם הטלפון מלא, מוותרים על העותקים האוטומטיים ומנסים שוב */
export async function makingRoom<T>(save: () => Promise<T>): Promise<T> {
  try {
    return await save();
  } catch (e) {
    if (!isFull(e)) throw e;
    await extraDb.run(['snapshots', 'images'], 'readwrite', async (t) => {
      await ask(t.objectStore('snapshots').clear());
      await ask(t.objectStore('images').clear());
    });
    return save();
  }
}

/** טלפון מדומה לבדיקות שמירה: זיכרון חדש, תקלות לפי הזמנה, וסגירה ופתיחה של האפליקציה */
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { vi } from 'vitest';
import type { Recipe } from '../types';
import { FIXTURES } from './fixtures';

export function newPhone() {
  vi.restoreAllMocks();
  vi.stubGlobal('indexedDB', new IDBFactory());
  clearLocalStorage();
}

export function clearLocalStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  });
}

/** פתיחה מחדש של האפליקציה: שום דבר לא נשאר בזיכרון חוץ ממה שבאמת נשמר */
export async function openApp() {
  vi.resetModules();
  const [storage, drafts, snapshots, backup, db] = await Promise.all([
    import('../lib/storage'),
    import('../lib/drafts'),
    import('../lib/snapshots'),
    import('../lib/backup'),
    import('../lib/db'),
  ]);
  return { ...storage, ...drafts, ...snapshots, ...backup, ...db };
}

type Method = 'put' | 'add' | 'get' | 'getAll' | 'delete';
/** תקלה בפעולה אחת במחסן אחד, שמגיעה כמו בטלפון: אחרי הבקשה ולא מיד. when בוחר לאילו רשומות */
export function breakStore(store: string, method: Method, { name = 'QuotaExceededError', when = (_arg: unknown): boolean => true, times = Infinity } = {}) {
  const real = IDBObjectStore.prototype[method] as (...args: unknown[]) => IDBRequest;
  let left = times;
  return vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (this: IDBObjectStore, ...args: unknown[]) {
    if (this.name !== store || left <= 0 || !when(args[0])) return real.apply(this, args) as never;
    left--;
    // פעולה שנכשלה לא כתבה כלום. לכן במקומה נשלחת בקשה אחרת, שרק חוזרת אחרי רגע
    const req = this.count();
    return {
      error: new DOMException('test', name),
      set onerror(report: (e: unknown) => void) {
        req.onsuccess = () => report({ preventDefault() {} });
      },
    } as never;
  });
}

export const recipe = (over: Partial<Recipe> = {}): Recipe => ({ ...FIXTURES[0], id: 'mine', title: 'קציצות', createdAt: 100, updatedAt: 100, ...over });
export const PHOTO = `data:image/jpeg;base64,${'QUJD'.repeat(2000)}`;
export const DAY = 24 * 60 * 60 * 1000;

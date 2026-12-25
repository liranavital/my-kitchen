import type { Page } from '@playwright/test';

/** מה שבאמת כתוב בטלפון, ולא מה שמוצג על המסך */
export const stored = <T>(page: Page, store: 'drafts' | 'snapshots' | 'trash'): Promise<T[]> =>
  page.evaluate(
    (name) =>
      new Promise<T[]>((resolve, reject) => {
        const req = indexedDB.open('my-kitchen-extra');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const all = req.result.transaction(name).objectStore(name).getAll();
          all.onsuccess = () => {
            req.result.close();
            resolve(all.result);
          };
        };
      }),
    store,
  );

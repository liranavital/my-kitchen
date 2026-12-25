import { expect, type Page } from '@playwright/test';
import type { Recipe, RecipeDraft } from '../src/types';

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

/** מחכה שמה שנכתב בטופס יישמר מעצמו */
export const draftSaved = (page: Page, title: string) =>
  expect.poll(async () => (await stored<{ draft: RecipeDraft }>(page, 'drafts')).map((d) => d.draft.title)).toContain(title);

/** המתכון כפי שהוא כתוב בספר */
export const inBook = (page: Page, id: string): Promise<Recipe> =>
  page.evaluate(
    (key) =>
      new Promise<Recipe>((resolve, reject) => {
        const req = indexedDB.open('my-kitchen');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const get = req.result.transaction('recipes').objectStore('recipes').get(key);
          get.onsuccess = () => {
            req.result.close();
            resolve(get.result);
          };
        };
      }),
    id,
  );

/** ממלא את הספר במתכונים האלה בלבד, כאילו היו שם מאז ומתמיד. נראה אחרי טעינה מחדש */
export const fillBook = (page: Page, recipes: Partial<Recipe>[]) =>
  page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('my-kitchen');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const t = req.result.transaction('recipes', 'readwrite');
          t.objectStore('recipes').clear();
          for (const r of list) t.objectStore('recipes').put(r);
          t.onerror = () => reject(t.error);
          t.oncomplete = () => {
            req.result.close();
            resolve();
          };
        };
      }),
    recipes,
  );

/** יצאה מהאפליקציה לוואטסאפ, והטלפון סגר אותה ברקע. תמיד קודם מסתירים ואז סוגרים */
export async function leaveApp(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

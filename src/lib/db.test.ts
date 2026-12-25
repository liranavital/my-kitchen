import { IDBDatabase } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { breakStore, newPhone, openApp, recipe } from '../test/phone';

beforeEach(newPhone);

describe('חיבור למאגר', () => {
  it('נפתח מחדש כשהטלפון סגר אותו ברקע', async () => {
    const app = await openApp();
    await app.openBook();
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(() => {
      throw new DOMException('The database connection is closing.', 'InvalidStateError');
    });
    await app.saveRecipe(recipe());
    expect(spy).toHaveBeenCalledTimes(2);
    expect((await app.readBook()).recipes.map((r) => r.id)).toContain('mine');
  });

  it('מנסה שוב כשהחיבור אבד באמצע הפעולה', async () => {
    const app = await openApp();
    await app.openBook();
    breakStore('recipes', 'put', { name: 'UnknownError', times: 1 });
    await app.saveRecipe(recipe());
    expect((await app.readBook()).recipes.map((r) => r.id)).toContain('mine');
  });

  it('מנסה פעם אחת בלבד, ואז אומר שנכשל', async () => {
    const app = await openApp();
    await app.openBook();
    const put = breakStore('recipes', 'put', { name: 'UnknownError' });
    await expect(app.saveRecipe(recipe())).rejects.toThrow();
    expect(put).toHaveBeenCalledTimes(2);
  });

  it('משחרר את המאגר כשחלון אחר צריך אותו, ונפתח שוב אחר כך', async () => {
    const app = await openApp();
    await app.openBook();
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase('my-kitchen-extra');
      req.onsuccess = () => resolve();
      req.onblocked = () => reject(new Error('blocked'));
    });
    await app.setMeta('lastCopyAt', 5);
    expect(await app.getMeta('lastCopyAt')).toBe(5);
  });

  it('פתיחה אחת שנכשלה לא נועלת את הספר: מנסים שוב, והוא נפתח', async () => {
    await (await openApp()).openBook();
    const app = await openApp();
    const failing = { error: new DOMException('test', 'NotReadableError') } as IDBOpenDBRequest;
    vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      setTimeout(() => failing.onerror?.({} as Event));
      return failing;
    });
    expect((await app.readBook()).recipes.length).toBeGreaterThan(0);
  });

  it('בקשה אחת שנדחתה לא מבטלת את מה שנכתב לידה', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe());
    await app.bookDb.run('recipes', 'readwrite', async (t) => {
      const store = t.objectStore('recipes');
      await app.ask(store.add(recipe())).catch(() => undefined); // כבר קיים
      await app.ask(store.put(recipe({ id: 'next' })));
    });
    expect((await app.readBook()).recipes.map((r) => r.id)).toContain('next');
  });

  it('גם כשמתברר רק בסוף הכתיבה שאין מקום, מפנים מקום והמתכון נשמר', async () => {
    const app = await openApp();
    const { recipes } = await app.openBook();
    await app.takeSnapshot(recipes);
    const real = IDBDatabase.prototype.transaction;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(function (this: IDBDatabase, ...args) {
      const t = real.apply(this, args);
      // כל הבקשות הצליחו, והדיסק התמלא כשהטלפון ניסה לסיים
      Object.defineProperty(t, 'oncomplete', { set() {} });
      t.addEventListener('complete', () => {
        Object.defineProperty(t, 'error', { value: new DOMException('test', 'QuotaExceededError') });
        t.onabort?.({} as never);
      });
      return t;
    });
    await app.saveRecipe(recipe());
    expect((await app.readBook()).recipes.map((r) => r.id)).toContain('mine');
    expect(await app.listSnapshots()).toEqual([]);
  });
});

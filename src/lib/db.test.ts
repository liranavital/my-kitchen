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
});

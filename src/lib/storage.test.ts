import { beforeEach, describe, expect, it, vi } from 'vitest';
import { upgradeSeeds } from './storage';
import { IDBObjectStore, IDBTransaction } from 'fake-indexeddb';
import { FIXTURES } from '../test/fixtures';
import { breakStore, clearLocalStorage, DAY, newPhone, openApp, PHOTO, recipe } from '../test/phone';
import type { Recipe } from '../types';

beforeEach(newPhone);

const ids = (book: { recipes: Recipe[] }) => book.recipes.map((r) => r.id).sort();
const find = (book: { recipes: Recipe[] }, id: string) => book.recipes.find((r) => r.id === id);

/** מה שהגרסה הקודמת של האפליקציה השאירה בטלפון */
async function oldInstall(records: object[], seedVersion = '2') {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('my-kitchen', 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore('recipes', { keyPath: 'id' });
      records.forEach((r) => store.put(r));
    };
    req.onsuccess = () => {
      req.result.close();
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
  localStorage.setItem('my-kitchen:seeded', '1');
  localStorage.setItem('my-kitchen:seedVersion', seedVersion);
}

/** רשומה גולמית, כמו שהיא יושבת במאגר */
const raw = (app: Awaited<ReturnType<typeof openApp>>, store: string, id: string) =>
  (store === 'recipes' ? app.bookDb : app.extraDb).run(store, 'readonly', (t) => app.ask(t.objectStore(store).get(id)));

describe('סכנה 1: שמירה שנכשלת', () => {
  it('נזרקת למסך, והמתכון לא נכתב למקום שאף אחד לא קורא', async () => {
    const app = await openApp();
    await app.openBook();
    breakStore('recipes', 'put');
    await expect(app.saveRecipe(recipe())).rejects.toThrow();
    vi.restoreAllMocks();
    expect(localStorage.getItem('my-kitchen:recipes')).toBeNull();
    expect(ids(await app.readBook())).not.toContain('mine');
  });

  it('מתכונים שנתקעו בגרסה הקודמת חוזרים לספר פעם אחת, בלי לדרוס גרסה חדשה', async () => {
    await oldInstall([recipe({ id: 'a', title: 'חדש', updatedAt: 9 }), recipe({ id: 'b', title: 'ישן', updatedAt: 1 })]);
    const stranded = [recipe({ id: 'a', title: 'ישן', updatedAt: 1 }), recipe({ id: 'b', title: 'חדש', updatedAt: 9 }), recipe({ id: 'c', title: 'אבוד', image: PHOTO })];
    localStorage.setItem('my-kitchen:recipes', JSON.stringify(stranded));
    let app = await openApp();
    const book = await app.openBook();
    expect(ids(book)).toEqual(['a', 'b', 'c']);
    expect([find(book, 'a')!.title, find(book, 'b')!.title, find(book, 'c')!.image]).toEqual(['חדש', 'חדש', PHOTO]);
    expect(localStorage.getItem('my-kitchen:recipes')).toBeNull();

    await app.deleteRecipe('c');
    app = await openApp();
    expect(ids(await app.openBook())).toEqual(['a', 'b']);
  });

  it('אם ההצלה נכשלת, הם נשארים במקומם לפעם הבאה', async () => {
    await oldInstall([recipe({ id: 'a' })]);
    localStorage.setItem('my-kitchen:recipes', JSON.stringify([recipe({ id: 'c' })]));
    breakStore('recipes', 'put');
    expect(ids(await (await openApp()).openBook())).toEqual(['a']);
    vi.restoreAllMocks();
    expect(ids(await (await openApp()).openBook())).toEqual(['a', 'c']);
  });
});

describe('מה שהטלפון עלול לזרוק', () => {
  it('בפתיחה מבקשים ממנו לא לפנות את הספר, וסירוב לא מפריע', async () => {
    const persist = vi.fn(() => Promise.reject(new Error('no')));
    vi.stubGlobal('navigator', { storage: { persist } });
    expect((await (await openApp()).openBook()).recipes.length).toBeGreaterThan(0);
    expect(persist).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('מה שנתקע בגרסה הקודמת ואי אפשר לקרוא נשאר שם, ורק מה שניצל יוצא', async () => {
    await oldInstall([]);
    const junk = { id: 'junk', x: 1 };
    localStorage.setItem('my-kitchen:recipes', JSON.stringify([junk, recipe({ id: 'c' })]));
    expect(ids(await (await openApp()).openBook())).toEqual(['c']);
    expect(JSON.parse(localStorage.getItem('my-kitchen:recipes')!)).toEqual([junk]);
  });
});

describe('סכנה 2: מתכוני הדוגמה', () => {
  it('נכנסים לספר חדש פעם אחת', async () => {
    const first = await (await openApp()).openBook();
    expect(first.recipes.length).toBeGreaterThan(0);
    expect(ids(await (await openApp()).openBook())).toEqual(ids(first));
  });

  it('לא דורסים מתכון ערוך, גם אם localStorage נמחק', async () => {
    let app = await openApp();
    const [seed] = (await app.openBook()).recipes;
    await app.saveRecipe({ ...seed, notes: 'הסוד שלי', updatedAt: 5000 });
    clearLocalStorage();
    app = await openApp();
    expect(find(await app.openBook(), seed.id)!.notes).toBe('הסוד שלי');
  });

  it('לא דורסים מתכון ערוך מהגרסה הקודמת, שאין לה סימון בתוך המאגר', async () => {
    await oldInstall([{ ...FIXTURES[1], notes: 'הסוד שלי', createdAt: 1, updatedAt: 2 }]);
    clearLocalStorage();
    const book = await (await openApp()).openBook();
    expect(book.recipes).toHaveLength(1);
    expect(book.recipes[0].notes).toBe('הסוד שלי');
  });

  it('לא חוזרים אחרי שהיא מחקה את כולם', async () => {
    let app = await openApp();
    for (const r of (await app.openBook()).recipes) await app.deleteRecipe(r.id);
    clearLocalStorage();
    app = await openApp();
    expect((await app.openBook()).recipes).toEqual([]);
  });

  it('לא חוזרים גם אם היא מחקה את כולם בגרסה הקודמת', async () => {
    await oldInstall([]);
    expect((await (await openApp()).openBook()).recipes).toEqual([]);
  });

  it('לא חוזרים גם אם היא מחקה את כולם בגרסה הראשונה, שעוד לא רשמה מספר', async () => {
    await oldInstall([]);
    localStorage.removeItem('my-kitchen:seedVersion');
    expect((await (await openApp()).openBook()).recipes).toEqual([]);
  });

  it('גם הגרסה הקודמת, אם תיפתח שוב, תדע שהם כבר נכנסו ולא תדרוס אותם', async () => {
    await (await openApp()).openBook();
    expect([localStorage.getItem('my-kitchen:seeded'), localStorage.getItem('my-kitchen:seedVersion')]).toEqual(['1', '2']);
  });

  it('ספר ריק שאי אפשר לדעת למה הוא ריק לא נפתח ולא מתמלא', async () => {
    await oldInstall([]);
    clearLocalStorage();
    breakStore('meta', 'get', { name: 'DataError' });
    await expect((await openApp()).openBook()).rejects.toThrow();
  });

  it('סימון שלא נקרא לא מונע פתיחה של ספר מלא', async () => {
    await oldInstall([recipe()]);
    breakStore('meta', 'get', { name: 'DataError' });
    expect(ids(await (await openApp()).openBook())).toEqual(['mine']);
  });

  it('ממלאים שדות חדשים למי שהתקינה בגרסה 1, במבנה הישן של מתכון', async () => {
    const { categories, tags: _, notes, occasions: _o, ...rest } = FIXTURES.find((r) => r.id === 'seed-chicken-soup')!;
    await oldInstall([{ ...rest, category: categories[0], secretNotes: notes, createdAt: 1, updatedAt: 1 }], '1');
    const [soup] = (await (await openApp()).openBook()).recipes;
    expect(soup).toMatchObject({ id: 'seed-chicken-soup', categories: ['soups'], notes });
    expect(soup.occasions?.length).toBeGreaterThan(0);
  });
});

describe('upgradeSeeds', () => {
  it('fills new seed fields for users seeded by an older version, without touching her edits', () => {
    const soup = FIXTURES.find((r) => r.id === 'seed-chicken-soup')!;
    const old: Recipe = { ...soup, occasions: undefined, from: undefined, story: 'הסיפור שלי', createdAt: 1, updatedAt: 1 };
    const mine: Recipe = { ...soup, id: 'my-own', occasions: undefined, createdAt: 1, updatedAt: 1 };
    const [up, ...rest] = upgradeSeeds([old, mine]);
    expect(rest).toEqual([]);
    expect(up.occasions).toEqual(soup.occasions);
    expect(up.from).toBe(soup.from);
    expect(up.story).toBe('הסיפור שלי');
  });
});

describe('סכנה 4: מחיקה', () => {
  const treasure = recipe({ image: PHOTO, notes: 'סוד', favorite: true, cookedCount: 3, lastCooked: 50, tags: ['פרווה'] });

  it('מתכון שנמחק חוזר בדיוק כמו שהיה, גם אחרי שהאפליקציה נסגרה', async () => {
    let app = await openApp();
    await app.openBook();
    await app.saveRecipe(treasure);
    await app.deleteRecipe('mine');
    app = await openApp();
    expect(ids(await app.openBook())).not.toContain('mine');
    expect((await app.listDeleted()).map((d) => d.recipe.title)).toEqual(['קציצות']);
    await app.restoreDeleted('mine');
    expect(find(await app.readBook(), 'mine')).toEqual(treasure);
    expect(await app.listDeleted()).toEqual([]);
  });

  it('אם אין איפה לשמור את המחיקה, המתכון נשאר בספר', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(treasure);
    breakStore('trash', 'put');
    await expect(app.deleteRecipe('mine')).rejects.toThrow();
    expect(ids(await app.readBook())).toContain('mine');
  });

  it('תקלה באמצע המחיקה או באמצע ההחזרה לא מאבדת את המתכון', async () => {
    let app = await openApp();
    await app.openBook();
    await app.saveRecipe(treasure);
    breakStore('recipes', 'delete');
    await expect(app.deleteRecipe('mine')).rejects.toThrow();
    vi.restoreAllMocks();
    app = await openApp();
    expect(find(await app.openBook(), 'mine')).toEqual(treasure);
    await vi.waitFor(async () => expect(await app.listDeleted()).toEqual([])); // הוא בספר, אז הוא לא "נמחק"

    await app.deleteRecipe('mine');
    breakStore('trash', 'delete');
    await app.restoreDeleted('mine');
    expect(find(await app.readBook(), 'mine')).toEqual(treasure);
    vi.restoreAllMocks();

    await app.deleteRecipe('mine');
    breakStore('recipes', 'put');
    await expect(app.restoreDeleted('mine')).rejects.toThrow();
    vi.restoreAllMocks();
    expect(await app.listDeleted()).toHaveLength(1);
  });

  it('נשמר 60 יום, ורק אז מתפנה', async () => {
    let app = await openApp();
    await app.openBook();
    await app.saveRecipe(treasure);
    await app.saveDraft(app.editDraftId('mine'), { title: 'באמצע' }, 'mine');
    await app.deleteRecipe('mine');
    app = await openApp();
    await app.openBook(Date.now() + 59 * DAY);
    await new Promise((r) => setTimeout(r, 30));
    expect(await app.listDeleted()).toHaveLength(1);
    app = await openApp();
    await app.openBook(Date.now() + 61 * DAY);
    await vi.waitFor(async () => expect(await app.listDeleted()).toEqual([]));
    expect(await app.listDrafts()).toEqual([]);
  });

  it('מתכון שהוצא פעמיים, משני חלונות, עדיין חוזר', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(treasure);
    await app.deleteRecipe('mine');
    await app.deleteRecipe('mine');
    await app.restoreDeleted('mine');
    expect(find(await app.readBook(), 'mine')).toEqual(treasure);
  });

  it('האחרון שיצא מהספר מופיע ראשון', async () => {
    const app = await openApp();
    await app.openBook();
    const now = vi.spyOn(Date, 'now');
    for (const [i, id] of ['b', 'a', 'c'].entries()) {
      await app.saveRecipe(recipe({ id }));
      now.mockReturnValue(1000 + i);
      await app.deleteRecipe(id);
    }
    expect((await app.listDeleted()).map((d) => d.id)).toEqual(['c', 'a', 'b']);
  });

  it('גרסה חדשה שנמחקה לא מתפנה בגלל גרסה ישנה שחזרה מעותק', async () => {
    let app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe({ title: 'חדש', updatedAt: 200 }));
    await app.deleteRecipe('mine');
    await app.mergeRecipes([recipe({ title: 'ישן', updatedAt: 100 })]);
    app = await openApp();
    await app.openBook();
    await new Promise((r) => setTimeout(r, 30));
    await app.restoreDeleted('mine');
    expect(find(await app.readBook(), 'mine')!.title).toBe('חדש');
  });
});

describe('סכנה 6: החזרה מעותק', () => {
  it('מוסיפה, מעדכנת רק בגרסה חדשה יותר, ולא מוחקת כלום', async () => {
    await oldInstall([recipe({ id: 'a', title: 'שלי, חדש', updatedAt: 9 }), recipe({ id: 'b', title: 'ישן', updatedAt: 1, cookedCount: 7 }), recipe({ id: 'only-here' })]);
    const app = await openApp();
    await app.openBook();
    const result = await app.mergeRecipes([recipe({ id: 'a', title: 'ישן', updatedAt: 1 }), recipe({ id: 'b', title: 'מעודכן', updatedAt: 9, cookedCount: 2 }), recipe({ id: 'c' })]);
    expect(result).toEqual({ added: 1, updated: 1, kept: 1 });
    const book = await app.readBook();
    expect(ids(book)).toEqual(['a', 'b', 'c', 'only-here']);
    expect(find(book, 'a')!.title).toBe('שלי, חדש');
    expect(find(book, 'b')).toMatchObject({ title: 'מעודכן', cookedCount: 7 });
  });

  it('בטלפון חדש, מתכון דוגמה שהיא ערכה פעם מנצח את הדוגמה שנכנסה עכשיו', async () => {
    const app = await openApp();
    const [seed] = (await app.openBook()).recipes;
    await app.mergeRecipes([{ ...seed, notes: 'הסוד שלי', createdAt: 1_600_000_000_000, updatedAt: 1_650_000_000_000 }]);
    expect(find(await app.readBook(), seed.id)!.notes).toBe('הסוד שלי');
  });

  it('עותק שנכשל באמצע לא משאיר חצי ספר', async () => {
    await oldInstall([recipe({ id: 'a' })]);
    const app = await openApp();
    await app.openBook();
    breakStore('recipes', 'put', { when: (r) => (r as Recipe).id === 'c' });
    await expect(app.mergeRecipes([recipe({ id: 'b' }), recipe({ id: 'c' })])).rejects.toThrow();
    vi.restoreAllMocks();
    expect(ids(await app.readBook())).toEqual(['a']);
  });
});

describe('טעות שכבר נשמרה', () => {
  const whole = recipe({ ingredients: ['קמח', '3 ביצים', 'סוכר'], image: PHOTO, notes: 'הסוד' });

  it('מה שהיה כתוב קודם נשאר בטלפון, וחוזר עם הלב והבישולים של היום', async () => {
    let app = await openApp();
    await app.openBook();
    await app.saveRecipe(whole);
    await app.saveRecipe({ ...whole, ingredients: ['קמח'], updatedAt: 200 });
    await app.updateRecipe('mine', (r) => ({ ...r, favorite: false, cookedCount: 2, lastCooked: 50 }));
    app = await openApp();
    const [before, ...rest] = await app.pastVersions('mine');
    expect(rest).toEqual([]);
    expect(before.recipe).toEqual(whole);

    const { recipe: back, replaced } = await app.bringBack(before.recipe);
    expect(back).toMatchObject({ ingredients: whole.ingredients, image: PHOTO, favorite: false, cookedCount: 2, createdAt: 100 });
    // חדשה מכל מה שהיה, כדי שעותק לא יחליף אותה בטעות
    expect(back.updatedAt).toBeGreaterThan(200);
    expect(find(await app.readBook(), 'mine')).toEqual(back);

    // גם על ההחזרה אפשר להתחרט
    expect((await app.pastVersions('mine')).map((v) => v.recipe.ingredients)).toEqual([['קמח']]);
    await app.bringBack(replaced);
    expect(find(await app.readBook(), 'mine')!.ingredients).toEqual(['קמח']);
  });

  it('גם הערה שנמחקה ומתכון שהתעדכן מעותק משאירים את מה שהיה', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(whole);
    await app.updateRecipe('mine', (r) => ({ ...r, notes: '', updatedAt: 200 }));
    await app.mergeRecipes([recipe({ title: 'מהעותק', updatedAt: 300 })]);
    expect((await app.pastVersions('mine')).map((v) => [v.recipe.title, v.recipe.notes])).toEqual([['קציצות', ''], ['קציצות', 'הסוד']]);
  });

  it('הגרסאות הקודמות יוצאות עם המתכון מהספר וחוזרות איתו', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(whole);
    await app.saveRecipe({ ...whole, title: 'שונה', updatedAt: 200 });
    await app.deleteRecipe('mine');
    await expect(app.bringBack(whole)).rejects.toThrow(); // לא מחזירים לחיים מתכון שהוצא
    await app.restoreDeleted('mine');
    expect((await app.pastVersions('mine')).map((v) => v.recipe)).toEqual([whole]);
  });

  it('בטלפון מלא המתכון נשמר, גם אם אין מקום לגרסה הקודמת', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(whole);
    breakStore('recipes', 'put', { when: (r) => 'past' in (r as object) });
    await app.saveRecipe({ ...whole, title: 'חדש', image: `${PHOTO}AAAA`, updatedAt: 200 });
    expect(find(await app.readBook(), 'mine')!.title).toBe('חדש');
    expect(await app.pastVersions('mine')).toEqual([]);
  });
});

describe('טלפון חדש', () => {
  it('הספר הוא בדיוק מה שבעותק: מתכון פתיחה שהיא הוציאה פעם לא חוזר', async () => {
    const app = await openApp();
    const [a, b, removed] = (await app.openBook()).recipes;
    const copy = [{ ...a, createdAt: 7, favorite: true }, { ...b, createdAt: 7, cookedCount: 3, lastCooked: 50 }, recipe()];
    await app.mergeRecipes(copy, { newPhone: true });
    const book = await app.readBook();
    expect(ids(book)).toEqual(ids({ recipes: copy }));
    for (const r of copy) expect(find(book, r.id)).toEqual(r);
    expect(ids(book)).not.toContain(removed.id);
  });

  it('אבל מתכון פתיחה שכבר נגעה בו, ומתכון שכבר הוסיפה, נשארים', async () => {
    const app = await openApp();
    const [hearted, edited, cooked] = (await app.openBook()).recipes;
    await app.updateRecipe(hearted.id, (r) => ({ ...r, favorite: true }));
    await app.saveRecipe({ ...edited, notes: 'שלי', updatedAt: Date.now() });
    await app.updateRecipe(cooked.id, (r) => ({ ...r, cookedCount: 1 }));
    await app.saveRecipe(recipe({ id: 'from-link' }));
    await app.mergeRecipes([recipe()], { newPhone: true });
    expect(ids(await app.readBook())).toEqual([hearted.id, edited.id, cooked.id, 'from-link', 'mine'].sort());
  });

  it('מתכון פתיחה שיש גם בעותק נשאר, ומה שכבר כתבה בטלפון החדש לא נדרס בגרסה ישנה', async () => {
    const app = await openApp();
    const [untouched, edited] = (await app.openBook()).recipes;
    await app.saveRecipe({ ...edited, notes: 'כתבתי עכשיו', updatedAt: Date.now() + 1 });
    await app.mergeRecipes([untouched, { ...edited, notes: 'ישן', createdAt: 1, updatedAt: 2 }], { newPhone: true });
    const book = await app.readBook();
    expect(ids(book)).toEqual([untouched.id, edited.id].sort());
    expect(find(book, edited.id)!.notes).toBe('כתבתי עכשיו');
  });

  it('בהחזרה רגילה שום מתכון פתיחה לא יוצא', async () => {
    const app = await openApp();
    const before = ids(await app.openBook());
    await app.mergeRecipes([recipe()]);
    expect(ids(await app.readBook())).toEqual([...before, 'mine'].sort());
  });
});

describe('הלב ויומן הבישולים בהחזרה מעותק', () => {
  it('חוזרים גם למתכון שנשאר כמו שהוא, והתוכן שלו לא משתנה', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe({ title: 'חדש', favorite: false, updatedAt: 200 }));
    expect(await app.mergeRecipes([recipe({ title: 'ישן', favorite: true, cookedCount: 3, lastCooked: 60 })])).toEqual({ added: 0, updated: 0, kept: 1 });
    expect(find(await app.readBook(), 'mine')).toMatchObject({ title: 'חדש', updatedAt: 200, favorite: true, cookedCount: 3, lastCooked: 60 });
    expect(await app.pastVersions('mine')).toEqual([]);
  });

  it('מי שרק בישלה לא נחשבת כמי שהורידה את הלב', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe({ favorite: false }));
    await app.updateRecipe('mine', (r) => ({ ...r, cookedCount: 1 }));
    await app.mergeRecipes([recipe({ favorite: true, favoriteAt: 500 })]);
    expect(find(await app.readBook(), 'mine')).toMatchObject({ favorite: true, cookedCount: 1 });
  });

  it('לב שהיא הורידה אחרי העותק לא חוזר', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe({ favorite: false }));
    const inCopy = await app.updateRecipe('mine', (r) => ({ ...r, favorite: true }));
    vi.spyOn(Date, 'now').mockReturnValue(inCopy.favoriteAt! + 1000);
    await app.updateRecipe('mine', (r) => ({ ...r, favorite: false }));
    await app.mergeRecipes([inCopy]);
    expect(find(await app.readBook(), 'mine')!.favorite).toBe(false);
  });
});

describe('סכנה 7: קריאה שנכשלת', () => {
  it('נזרקת, ולא מוצגת כספר ריק', async () => {
    await oldInstall([recipe()]);
    const app = await openApp();
    breakStore('recipes', 'getAll', { name: 'DataError' });
    breakStore('recipes', 'get', { name: 'DataError' });
    await expect(app.openBook()).rejects.toThrow();
  });

  it('פתיחה שלא חוזרת לעולם מסתיימת בהודעה, ולא במסך ריק', async () => {
    vi.useFakeTimers();
    vi.spyOn(indexedDB, 'open').mockReturnValue({} as IDBOpenDBRequest);
    const opening = (await openApp()).readBook();
    const failed = expect(opening).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(60_000);
    await failed;
    vi.useRealTimers();
  });

  it('רשומה פגומה אחת לא מפילה את השאר, ולא נמחקת', async () => {
    await oldInstall([recipe({ id: 'a' }), recipe({ id: 'bad' }), recipe({ id: 'c' })]);
    const app = await openApp();
    breakStore('recipes', 'getAll', { name: 'DataError' });
    breakStore('recipes', 'get', { name: 'DataError', when: (id) => id === 'bad' });
    const book = await app.openBook();
    expect(ids(book)).toEqual(['a', 'c']);
    expect(book.damaged).toBe(1);
    // אפשר להציל אותה מעותק, גם כשאי אפשר לקרוא אותה
    expect(await app.mergeRecipes([recipe({ id: 'bad', title: 'ניצל' })])).toEqual({ added: 1, updated: 0, kept: 0 });
    vi.restoreAllMocks();
    expect(find(await app.readBook(), 'bad')!.title).toBe('ניצל');
  });

  it('תוכן זר במאגר נספר ונשאר, ומתכון בלי שם מוצג עם שם זמני', async () => {
    await oldInstall([recipe({ id: 'a' }), { id: 'junk', x: 1 }, { ...recipe({ id: 'nameless' }), title: '' }]);
    const app = await openApp();
    const book = await app.openBook();
    expect(ids(book)).toEqual(['a', 'nameless']);
    expect(find(book, 'nameless')!.title).toBe('מתכון בלי שם');
    expect(book.damaged).toBe(1);
    expect(await raw(app, 'recipes', 'junk')).toEqual({ id: 'junk', x: 1 });
  });

  it('גם כשנשארו בו רק מצרכים, או רק הכנה, מתכון בלי שם לא נעלם', async () => {
    await oldInstall([{ ...recipe({ id: 'a', steps: [] }), title: '' }, { ...recipe({ id: 'b', ingredients: [] }), title: '' }]);
    expect(ids(await (await openApp()).openBook())).toEqual(['a', 'b']);
  });
});

describe('פעולות במקביל', () => {
  it('לב ו"בישלתי" באותו רגע נשמרים שניהם', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe({ favorite: false }));
    await Promise.all([
      app.updateRecipe('mine', (r) => ({ ...r, favorite: !r.favorite })),
      app.updateRecipe('mine', (r) => ({ ...r, cookedCount: (r.cookedCount ?? 0) + 1 })),
      app.updateRecipe('mine', (r) => ({ ...r, cookedCount: (r.cookedCount ?? 0) + 1 })),
    ]);
    expect(find(await app.readBook(), 'mine')).toMatchObject({ favorite: true, cookedCount: 2 });
  });

  it('שמירה של עריכה לא מוחקת בישול שנרשם בינתיים', async () => {
    const app = await openApp();
    await app.openBook();
    const opened = await app.saveRecipe(recipe());
    await app.updateRecipe('mine', (r) => ({ ...r, cookedCount: 1, lastCooked: 77 }));
    const saved = await app.saveRecipe({ ...opened, title: 'ערוך' });
    expect(saved).toMatchObject({ title: 'ערוך', cookedCount: 1, lastCooked: 77 });
    expect(find(await app.readBook(), 'mine')).toEqual(saved);
  });

  it('שינוי במתכון שנמחק בחלון אחר לא מחזיר אותו לחיים', async () => {
    const app = await openApp();
    await app.openBook();
    await expect(app.updateRecipe('gone', (r) => r)).rejects.toThrow();
    expect(ids(await app.readBook())).not.toContain('gone');
  });
});

it('שינוי בחלון אחד מגיע לחלון השני, עד שהוא מפסיק להקשיב', async () => {
  const listeners = new Set<() => void>();
  vi.stubGlobal('BroadcastChannel', class {
    mine = new Set<() => void>();
    addEventListener = (_: string, f: () => void) => void (listeners.add(f), this.mine.add(f));
    removeEventListener = (_: string, f: () => void) => void listeners.delete(f);
    postMessage = () => listeners.forEach((f) => this.mine.has(f) || f()); // כמו בדפדפן: מי ששלח לא שומע את עצמו
  });
  const [phone, browser] = [await openApp(), await openApp()];
  const reread = vi.fn();
  const stop = browser.onOtherWindowChange(reread);
  phone.announceChange();
  expect(reread).toHaveBeenCalledTimes(1);
  stop();
  phone.announceChange();
  expect(reread).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
});

describe('טלפון מלא', () => {
  it('הספר נפתח עם כל המתכונים גם כשאי אפשר לכתוב את הסימונים הישנים', async () => {
    const phone = await openApp();
    await phone.openBook();
    await phone.saveRecipe(recipe());
    const real = localStorage;
    vi.stubGlobal('localStorage', { getItem: (k: string) => real.getItem(k), removeItem: () => undefined, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } });
    const again = await openApp();
    expect((await again.openBook()).recipes.map((r) => r.title)).toContain('קציצות');
  });

  it('מוותרים על העותקים האוטומטיים, והמתכון נשמר', async () => {
    const app = await openApp();
    const { recipes } = await app.openBook();
    await app.takeSnapshot(recipes);
    breakStore('recipes', 'put', { times: 1 });
    await app.saveRecipe(recipe());
    expect(ids(await app.readBook())).toContain('mine');
    expect(await app.listSnapshots()).toEqual([]);

    vi.restoreAllMocks();
    await app.takeSnapshot(recipes);
    breakStore('drafts', 'put', { times: 1 });
    await app.createDraft({ title: 'באמצע' });
    expect(await app.listDrafts()).toHaveLength(1);
    expect(await app.listSnapshots()).toEqual([]);
  });
});

describe('האייפון סוגר את האפליקציה מיד אחרי שכתבה', () => {
  it('הפעולה נסגרת ברגע שהכתיבה נשלחה, ולא מחכה לתשובה: פעולה פתוחה הייתה מתבטלת', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe());
    const order: string[] = [];
    const put = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      const req = put.apply(this, args);
      req.addEventListener('success', () => order.push('written'));
      return req;
    });
    const commit = IDBTransaction.prototype.commit;
    vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementation(function (this: IDBTransaction) {
      order.push('closed');
      commit.call(this);
    });
    await app.updateRecipe('mine', (r) => ({ ...r, notes: 'בלי סוכר' }));
    expect(order).toEqual(['closed', 'written']);
    expect(find(await app.readBook(), 'mine')?.notes).toBe('בלי סוכר');
  });
});

describe('עותק ממסך התקלה', () => {
  beforeEach(() => void vi.stubGlobal('location', { origin: 'https://my-kitchen.example.com' }));
  const put = (app: Awaited<ReturnType<typeof openApp>>, ...records: unknown[]) =>
    app.bookDb.run('recipes', 'readwrite', async (t) => {
      for (const r of records) await app.ask(t.objectStore('recipes').put(r));
    });

  it('מתכון בלי שם, שמופיע בספר, חוזר גם מהעותק', async () => {
    const app = await openApp();
    const { title: _, ...nameless } = recipe({ id: 'nameless', ingredients: ['2 ביצים'], steps: ['מערבבים'] });
    await put(app, recipe({ id: 'ok' }), nameless);
    const shown = (await app.readBook()).recipes;
    expect(shown.map((r) => r.id)).toContain('nameless');
    const { recipes, unfinished, whole } = await app.bookAsStored();
    expect(whole).toBe(true);
    expect(app.openCopy(app.buildCopy(recipes, 1, unfinished)).recipes).toEqual(shown);
    // גם כשאין בעותק שום דבר אחר
    expect(app.openCopy(app.buildCopy([nameless as Recipe])).recipes).toMatchObject([{ id: 'nameless', ingredients: ['2 ביצים'] }]);
  });

  it('מתכון שהטלפון לא מצליח לקרוא: השאר נשלחים, והעותק יודע שהוא לא שלם', async () => {
    const app = await openApp();
    await put(app, recipe({ id: 'a' }), recipe({ id: 'b' }));
    breakStore('recipes', 'getAll', { name: 'DataError' });
    breakStore('recipes', 'get', { name: 'DataError', when: (key) => key === 'b' });
    const { recipes, whole } = await app.bookAsStored();
    expect(recipes.map((r) => r.id)).toEqual(['a']);
    expect(whole).toBe(false);
  });

  it('גם כשרק מה שהתחילה לכתוב לא נקרא', async () => {
    const app = await openApp();
    await put(app, recipe({ id: 'a' }));
    breakStore('drafts', 'getAll', { name: 'DataError' });
    expect(await app.bookAsStored()).toMatchObject({ recipes: [{ id: 'a' }], unfinished: [], whole: false });
  });

  it('עותק חסר לא נרשם כעותק האחרון, ועותק שלם כן', async () => {
    const app = await openApp();
    vi.stubGlobal('navigator', { userAgent: 'iPhone', canShare: () => true, share: () => Promise.resolve() });
    expect(await app.sendCopy([recipe()], 500, [], false)).toBe('sent');
    expect(await app.lastCopyAt()).toBeUndefined();
    expect(await app.sendCopy([recipe()], 600)).toBe('sent');
    expect(await app.lastCopyAt()).toBe(600);
  });

  it('ספר ריק עם מתכון שהתחילה: גם הוא חוזר', async () => {
    const app = await openApp();
    await app.createDraft({ title: 'עוגה באמצע' });
    const { recipes, unfinished } = await app.bookAsStored();
    const back = app.openCopy(app.buildCopy(recipes, 1, unfinished));
    expect(back.recipes).toEqual([]);
    expect(back.unfinished).toMatchObject([{ draft: { title: 'עוגה באמצע' } }]);
  });
});

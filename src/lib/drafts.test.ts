import { beforeEach, describe, expect, it, vi } from 'vitest';
import { breakStore, newPhone, openApp, PHOTO, recipe } from '../test/phone';
import { missingDrafts, parseDrafts, type StoredDraft } from './drafts';

beforeEach(newPhone);

describe('סכנה 5: מתכון באמצע כתיבה', () => {
  it('נשמר עם התמונה, ומחכה גם אחרי שהאפליקציה נסגרה', async () => {
    let app = await openApp();
    const id = await app.createDraft({ title: 'עוגה' });
    await app.saveDraft(id, { title: 'עוגת גבינה', image: PHOTO, ingredients: ['3 ביצים'] });
    app = await openApp();
    expect((await app.getDraft(id))!.draft).toEqual({ title: 'עוגת גבינה', image: PHOTO, ingredients: ['3 ביצים'] });
  });

  it('בהקלדה מהירה, מה שנכתב אחרון הוא מה שנשמר', async () => {
    let app = await openApp();
    const id = await app.createDraft({});
    const put = vi.spyOn(app.extraDb, 'run');
    await Promise.all(Array.from({ length: 30 }, (_, i) => app.saveDraft(id, { title: `עוגה ${i}` })));
    expect(put.mock.calls.length).toBeLessThan(5); // לא כותבים 30 פעם את אותה תמונה
    app = await openApp();
    expect((await app.getDraft(id))!.draft.title).toBe('עוגה 29');
  });

  it('מה שנכתב נקרא מיד, גם אם השמירה עוד בדרך', async () => {
    const app = await openApp();
    const id = await app.createDraft({ title: 'א' });
    void app.saveDraft(id, { title: 'ב' });
    expect((await app.getDraft(id))!.draft.title).toBe('ב');
  });

  it('אחרי שהמתכון נשמר בספר, שמירה מאוחרת מהטופס לא מחזירה את הטיוטה', async () => {
    let app = await openApp();
    const id = app.editDraftId('mine');
    await app.getDraft(id);
    void app.saveDraft(id, { title: 'לפני' }, 'mine');
    const deleting = app.deleteDraft(id);
    void app.saveDraft(id, { title: 'ציור מחדש של הטופס' }, 'mine');
    await deleting;
    await app.saveDraft(id, { title: 'סגירת המסך' }, 'mine');
    app = await openApp();
    expect(await app.listDrafts()).toEqual([]);
  });

  it('אבל עריכה חדשה של אותו מתכון נשמרת כרגיל', async () => {
    const app = await openApp();
    const id = app.editDraftId('mine');
    await app.deleteDraft(id);
    expect(await app.getDraft(id)).toBeNull();
    await app.saveDraft(id, { title: 'שוב' }, 'mine');
    expect(await app.listDrafts()).toMatchObject([{ id, recipeId: 'mine', draft: { title: 'שוב' } }]);
  });

  it('טיוטה שהוסרה חוזרת בדיוק כמו שהייתה', async () => {
    let app = await openApp();
    const id = await app.createDraft({ title: 'א', image: PHOTO });
    const [entry] = await app.listDrafts();
    await app.deleteDraft(id);
    await app.restoreDraft(entry);
    app = await openApp();
    expect(await app.listDrafts()).toEqual([entry]);
  });

  it('טופס שהתרוקן לא משאיר טיוטה', async () => {
    const app = await openApp();
    const id = await app.createDraft({ title: 'א' });
    await app.saveDraft(id, { title: '', servings: 4 });
    expect(await app.listDrafts()).toEqual([]);
  });

  it('מוחזרות מהחדשה לישנה', async () => {
    const app = await openApp();
    const now = vi.spyOn(Date, 'now');
    now.mockReturnValue(1);
    const old = await app.createDraft({ title: 'ישנה' });
    now.mockReturnValue(2);
    const fresh = await app.createDraft({ title: 'חדשה' });
    expect((await app.listDrafts()).map((d) => d.id)).toEqual([fresh, old]);
  });
});

describe('עריכה של מתכון שכבר בספר', () => {
  it('נשמר רק מה שהשתנה, כך שהערה חדשה יותר לא חוזרת אחורה', async () => {
    const { changesFrom } = await openApp();
    const recipe = { title: 'מרק', notes: 'ישן', ingredients: ['1 בצל'], tags: [], servings: 4 };
    const edits = changesFrom(recipe, { ...recipe, ingredients: ['2 בצלים'], tags: [], occasions: [], story: '' });
    expect(edits).toEqual({ ingredients: ['2 בצלים'] });
    expect({ ...recipe, notes: 'חדש', ...edits }).toMatchObject({ notes: 'חדש', ingredients: ['2 בצלים'] });
  });
  it('גם מחיקה של שדה היא שינוי', async () => {
    const { changesFrom } = await openApp();
    expect(changesFrom({ notes: 'ישן', image: PHOTO }, { notes: '', image: undefined })).toEqual({ notes: '', image: undefined });
  });
  it('שינוי קטן נשמר גם בלי שם ומצרכים, ועריכה שחזרה למצב המקורי נעלמת', async () => {
    let app = await openApp();
    await app.saveDraft('edit:r1', { servings: 6 }, 'r1');
    app = await openApp();
    expect((await app.getDraft('edit:r1'))?.draft).toEqual({ servings: 6 });
    await app.saveDraft('edit:r1', {}, 'r1');
    expect(await app.getDraft('edit:r1')).toBeNull();
  });
});

describe('מתכון באמצע כתיבה בתוך עותק של הספר', () => {
  const cake: StoredDraft = { id: 'cake', draft: { title: 'עוגה', ingredients: ['3 ביצים'] }, updatedAt: 5 };
  const fix: StoredDraft = { id: 'edit:mine', recipeId: 'mine', draft: { servings: 6 }, updatedAt: 5 };

  it('חוזר כמו שהיה, ומה שלא תקין או ריק נשאר בחוץ', () => {
    expect(parseDrafts([cake, fix])).toEqual([cake, fix]);
    expect(parseDrafts([null, 5, {}, { id: 'a', draft: 'x' }, { id: 'b', draft: { title: ' ' } }, { ...fix, draft: {} }])).toEqual([]);
    for (const none of [undefined, null, 'x', {}]) expect(parseDrafts(none)).toEqual([]);
    // מזהה מוזר מוחלף, ותיקון לא יכול להתחזות לתיקון של מתכון אחר
    const [odd, other] = parseDrafts([{ ...cake, id: 'edit:mine' }, { ...fix, id: 'cake' }]);
    expect(odd.id).toMatch(/^[\w-]+$/);
    expect(other.id).toBe('edit:mine');
  });

  it('לא מחליף מה שחדש יותר בטלפון, ולא מחזיר מה שכבר הפך למתכון', () => {
    expect(missingDrafts([cake], [], [], [])).toEqual([cake]);
    expect(missingDrafts([cake], [{ ...cake, updatedAt: 4 }], [], [])).toEqual([cake]);
    expect(missingDrafts([cake], [{ ...cake, updatedAt: 6 }], [], [])).toEqual([]);
    expect(missingDrafts([cake], [], [], [recipe({ title: 'עוגה', ingredients: ['3 ביצים', 'סוכר'] })])).toEqual([]);
    // אותו שם, אבל יש כאן שורה שאין במתכון
    expect(missingDrafts([cake], [], [], [recipe({ title: 'עוגה', ingredients: ['סוכר'] })])).toEqual([cake]);
  });

  it('תיקון של מתכון חוזר רק כשהמתכון לא השתנה מאז', () => {
    const inCopy = [recipe({ updatedAt: 100 })];
    expect(missingDrafts([fix], [], inCopy, [])).toEqual([fix]);
    expect(missingDrafts([fix], [], inCopy, inCopy)).toEqual([fix]);
    expect(missingDrafts([fix], [], inCopy, [recipe({ updatedAt: 101 })])).toEqual([]);
    expect(missingDrafts([fix], [], [], [recipe()])).toEqual([]);
  });
});

describe('כשהטלפון לא נותן לכתוב', () => {
  it('השמירה מדווחת, והתוכן נשאר בזיכרון ונכתב בפעם הבאה', async () => {
    let app = await openApp();
    const broken = breakStore('drafts', 'put');
    const id = await app.createDraft({ title: 'מהאתר' });
    expect((await app.getDraft(id))!.draft.title).toBe('מהאתר');
    await expect(app.saveDraft(id, { title: 'מהאתר, ערוך' })).rejects.toThrow();
    broken.mockRestore();
    await app.saveDraft(id, { title: 'מהאתר, ערוך שוב' });
    app = await openApp();
    expect((await app.getDraft(id))!.draft.title).toBe('מהאתר, ערוך שוב');
  });

  it('מחיקה שנכשלה לא נראית כמו שמירה שנכשלה', async () => {
    const app = await openApp();
    const id = await app.createDraft({ title: 'א' });
    breakStore('drafts', 'delete');
    await expect(app.deleteDraft(id)).resolves.toBeUndefined();
  });
});

describe('טיוטות מהגרסה הקודמת', () => {
  const old = { id: 'old', draft: { title: 'התחלתי אתמול' }, updatedAt: 7 };

  it('עוברות פעם אחת, ונמחקות מהמקום הישן רק אחרי שנכתבו', async () => {
    localStorage.setItem('mk:drafts', JSON.stringify([old]));
    const broken = breakStore('drafts', 'put');
    await (await openApp()).listDrafts();
    expect(localStorage.getItem('mk:drafts')).not.toBeNull();
    broken.mockRestore();

    let app = await openApp();
    expect(await app.listDrafts()).toEqual([old]);
    expect(localStorage.getItem('mk:drafts')).toBeNull();
    await app.deleteDraft('old');
    app = await openApp();
    expect(await app.listDrafts()).toEqual([]);
  });

  it('תוכן לא קריא לא חוסם טיוטות חדשות', async () => {
    localStorage.setItem('mk:drafts', '{oops');
    const app = await openApp();
    const id = await app.createDraft({ title: 'חדשה' });
    expect((await app.listDrafts()).map((d) => d.id)).toEqual([id]);
  });
});

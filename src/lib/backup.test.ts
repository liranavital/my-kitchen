import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY, newPhone, openApp, PHOTO, recipe } from '../test/phone';
import { FIXTURES } from '../test/fixtures';
import { bringsMarks, buildCopy, CopyError, copyLetter, copyName, copyReminder, isNewBook, lastCopyText, mergeText, olderVersions, openCopy, previewMerge, readCopy, RESTORE_BOOK } from './backup';
import type { Recipe } from '../types';

const APP = 'https://kitchen.example.com';
beforeEach(() => {
  newPhone();
  vi.stubGlobal('location', { origin: APP });
});

const NOW = new Date(2026, 11, 25, 12).getTime();
const full: Recipe = recipe({
  image: PHOTO,
  notes: 'הסוד:\nלא לערבב "חזק" <3',
  tags: ['פרווה', 'מהיר'],
  categories: ['mains', 'holidays'],
  favorite: true,
  cookedCount: 4,
  lastCooked: 99,
  from: 'סבתא',
  story: 'סיפור',
  occasions: ['shabbat'],
  source: { url: 'https://example.com/a', site: 'example.com' },
});

describe('עותק של הספר', () => {
  it('הולך וחוזר בלי לאבד שום שדה', () => {
    expect(openCopy(buildCopy([full, recipe({ id: 'b' })], NOW)).recipes).toEqual([full, recipe({ id: 'b' })]);
  });

  it('עותק שנשמר בגרסה הקודמת של האפליקציה עדיין נפתח', () => {
    const { categories: _, tags: _t, notes, ...rest } = full;
    const old = { app: 'my-kitchen', version: 1, exportedAt: '2026-09-01T10:00:00.000Z', recipes: [{ ...rest, category: 'soups', secretNotes: notes }] };
    expect(openCopy(JSON.stringify(old, null, 2)).recipes).toEqual([{ ...full, categories: ['soups'], tags: [] }]);
    expect(openCopy(JSON.stringify(old.recipes)).recipes).toHaveLength(1);
  });

  it('מה שהוא לא עותק מקבל הסבר פשוט', async () => {
    for (const bad of ['', 'שלום', '{', 'null', '7', '{}', '{"recipes":{}}', '[]', '{"recipes":[]}', '[1,null,"x",{"a":1}]']) {
      expect(() => openCopy(bad), bad).toThrow(CopyError);
    }
    const huge = { size: 3e9, text: vi.fn() } as unknown as File;
    await expect(readCopy(huge)).rejects.toThrow(CopyError);
    expect(huge.text).not.toHaveBeenCalled();
  });

  it('עותק גדול, עם תמונה לכל מתכון, נפתח', async () => {
    const heavy = { size: 90 * 1024 * 1024, text: async () => buildCopy([full], NOW) } as unknown as File;
    expect((await readCopy(heavy)).recipes).toEqual([full]);
  });

  it('מתכון שמופיע פעמיים נכנס פעם אחת, בגרסה החדשה', () => {
    const list = [recipe({ title: 'ישן', updatedAt: 1 }), recipe({ title: 'חדש', updatedAt: 3 }), recipe({ title: 'אמצע', updatedAt: 2 })];
    expect(openCopy(JSON.stringify(list)).recipes.map((r) => r.title)).toEqual(['חדש']);
  });

  it('עותק זדוני לא משפיע על שום דבר חוץ מהמתכונים שבו', () => {
    const evil = `[{"title":"א","__proto__":{"polluted":true},"id":"__proto__"},{"title":"ב","id":"constructor","image":"javascript:alert(1)","source":{"url":"javascript:alert(1)"}}]`;
    const list = openCopy(evil).recipes;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(list.map((r) => r.title)).toEqual(['א', 'ב']);
    expect(list.some((r) => r.id in {})).toBe(false);
    expect(list[1]).toMatchObject({ image: undefined, source: undefined });
  });

  it('גם מה שעוד לא סיימה לכתוב נכנס אליו, ובעותק ישן פשוט אין', () => {
    const unfinished = [{ id: 'cake', draft: { title: 'עוגה באמצע' }, updatedAt: 5 }];
    expect(openCopy(buildCopy([full], NOW, unfinished))).toEqual({ recipes: [full], unfinished });
    expect(openCopy(JSON.stringify({ app: 'my-kitchen', version: 2, recipes: [full] })).unfinished).toEqual([]);
    expect(openCopy(JSON.stringify([full])).unfinished).toEqual([]);
  });

  it('השם שלו מסביר לבד מה זה וממתי', () => {
    expect(copyName(NOW)).toBe('המטבח של אמא - עותק של הספר 25.12.2026');
  });

  it('המכתב שנשלח איתו אומר מה זה, איפה הספר, ועל מה לוחצים', () => {
    const letter = copyLetter(NOW);
    for (const part of ['ספר המתכונים של פרח', '25.12.2026', APP, RESTORE_BOOK, 'להחזיר מתוך עותק']) expect(letter).toContain(part);
    expect(letter).not.toMatch(/קובץ|גיבוי|ייבוא/);
  });

  it('גם מי שפותח את העותק עצמו רואה קודם את ההסבר', () => {
    expect(buildCopy([full], NOW).slice(0, 80)).toContain('זה עותק של ספר המתכונים של פרח');
  });
});

describe('שליחה', () => {
  interface Parcel {
    files: File[];
    text?: string;
  }
  const phone = (share: () => Promise<void>, accepts = (_: Parcel) => true, userAgent = 'Android') => {
    const spy = vi.fn((_: Parcel) => share());
    vi.stubGlobal('navigator', { userAgent, canShare: accepts, share: spy });
    return spy;
  };
  const ok = () => Promise.resolve();

  it('נרשמת רק כשהעותק באמת נשלח', async () => {
    const app = await openApp();
    phone(() => Promise.reject(new DOMException('', 'AbortError')));
    expect(await app.sendCopy([full], NOW)).toBe('cancelled');
    expect(await app.lastCopyAt()).toBeUndefined();
    phone(ok);
    expect(await app.sendCopy([full], NOW)).toBe('sent');
    expect(await app.lastCopyAt()).toBe(NOW);
  });

  it('עותק שרק ירד לטלפון לא נרשם כשליחה, עד שהיא מספרת ששלחה אותו', async () => {
    const app = await openApp();
    phone(ok, () => false);
    vi.stubGlobal('document', { createElement: () => ({ click() {}, remove() {} }), body: { append() {} } });
    expect(await app.sendCopy([full], NOW)).toBe('downloaded');
    expect(await app.lastCopyAt()).toBeUndefined();
    expect(await app.waitingCopyAt()).toBe(NOW);
    await app.copyWasSent(NOW);
    expect(await app.lastCopyAt()).toBe(NOW);
    expect(await app.waitingCopyAt()).toBeUndefined();
  });

  it('כשאי אפשר לשתף, או שהשיתוף נתקע, העותק באמת יורד לטלפון ואפשר להחזיר ממנו הכול', async () => {
    const app = await openApp();
    const urls = new Map<string, File>();
    vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => (urls.set(`blob:${urls.size}`, file as File), `blob:${urls.size - 1}`));
    const landed: { name: string; file: File }[] = [];
    const link = { href: '', download: '', remove() {}, click: () => landed.push({ name: link.download, file: urls.get(link.href)! }) };
    vi.stubGlobal('document', { createElement: () => link, body: { append() {} } });
    phone(ok, () => false);
    expect(await app.sendCopy([full], NOW)).toBe('downloaded');
    phone(() => Promise.reject(new DOMException('', 'NotAllowedError')));
    expect(await app.sendCopy([full], NOW)).toBe('downloaded');
    expect(landed.map((l) => l.name)).toEqual(Array(2).fill('המטבח של אמא - עותק של הספר 25.12.2026.json'));
    for (const { file } of landed) expect((await readCopy(file)).recipes).toEqual([full]);
  });

  it('באנדרואיד, שלא משתף json, נשלח אותו תוכן כטקסט, יחד עם המכתב', async () => {
    const share = phone(ok, ({ files }) => files[0].name.endsWith('.txt'));
    await (await openApp()).sendCopy([full], NOW);
    const [{ files, text }] = share.mock.calls[0];
    expect(files[0].name).toBe('המטבח של אמא - עותק של הספר 25.12.2026.txt');
    expect(openCopy(await files[0].text()).recipes).toEqual([full]);
    expect(text).toBe(copyLetter(NOW));
  });

  it('טלפון שלא מוכן למילים ולעותק יחד מקבל את העותק לבד', async () => {
    const share = phone(ok, ({ text }) => !text);
    expect(await (await openApp()).sendCopy([full], NOW)).toBe('sent');
    const [{ files, text }] = share.mock.calls[0];
    expect([text, files[0].name]).toEqual([undefined, 'המטבח של אמא - עותק של הספר 25.12.2026.json']);
  });

  it('באייפון נשלח רק העותק, כדי שהמילים לא יידחקו במקומו', async () => {
    const share = phone(ok, () => true, 'iPhone');
    await (await openApp()).sendCopy([full], NOW);
    expect(share.mock.calls[0][0].text).toBeUndefined();
    expect(share.mock.calls[0][0].files).toHaveLength(1);
  });
});

describe('copyReminder', () => {
  const hers = Array.from({ length: 5 }, (_, i) => recipe({ id: `r${i}`, updatedAt: NOW - 10 * DAY }));

  it('שקטה כשאין הרבה מה לאבד', () => {
    expect(copyReminder(hers.slice(1), undefined, NOW)).toBeNull();
    const starters = FIXTURES.map((r, i) => ({ ...r, createdAt: NOW, updatedAt: i }));
    expect(copyReminder([...starters, ...hers.slice(1)], undefined, NOW)).toBeNull();
    // מתכון דוגמה שהיא ערכה נחשב שלה
    expect(copyReminder([{ ...FIXTURES[0], createdAt: 1, updatedAt: 2 }, ...hers.slice(1)], undefined, NOW)).toContain('5 מתכונים שלך');
  });

  it('מזכירה אחרי חודש, ורק אם יש משהו שעוד לא בעותק', () => {
    expect(copyReminder(hers, NOW - 29 * DAY, NOW)).toBeNull();
    expect(copyReminder(hers, NOW - 31 * DAY, NOW)).toContain('עותק חדש');
    const quiet = hers.map((r) => ({ ...r, updatedAt: NOW - 90 * DAY }));
    expect(copyReminder(quiet, NOW - 31 * DAY, NOW)).toBeNull();
    // מספיק מתכון אחד שהשתנה מאז
    expect(copyReminder([...quiet, hers[0]], NOW - 31 * DAY, NOW)).toContain('עותק חדש');
  });
});

describe('מה יש בעותק ואין בספר', () => {
  const starter: Recipe = { ...FIXTURES[0], favorite: false, createdAt: 9, updatedAt: 1 };

  it('גרסה ישנה ושונה לא מוסתרת ממנה', () => {
    const now = recipe({ ingredients: ['קמח'], updatedAt: 200 });
    const version = recipe({ ingredients: ['קמח', 'סוכר'] });
    expect(olderVersions([now], [version])).toEqual([{ version, now }]);
    expect(olderVersions([now], [{ ...now, updatedAt: 100, favorite: false }])).toEqual([]); // אותו תוכן
    expect(olderVersions([version], [now])).toEqual([]); // חדשה יותר: מתעדכנת לבד
    expect(olderVersions([], [version])).toEqual([]);
    // מתכון פתיחה שהאפליקציה עצמה ניסחה מחדש הוא לא שינוי שלה
    expect(olderVersions([starter], [{ ...starter, story: 'נוסח ישן' }])).toEqual([]);
    // אבל מתכון פתיחה שהיא שינתה כאן, אפשר לחזור לנוסח שהיה
    const edited = { ...starter, notes: 'שלי', updatedAt: 200 };
    expect(olderVersions([edited], [starter])).toEqual([{ version: starter, now: edited }]);
  });

  it('לבבות ובישולים שחסרים נחשבים משהו להחזיר', () => {
    expect(bringsMarks([starter], [{ ...starter, favorite: true }])).toBe(true);
    expect(bringsMarks([starter], [{ ...starter, cookedCount: 2 }])).toBe(true);
    expect(bringsMarks([{ ...starter, favoriteAt: 9 }], [{ ...starter, favorite: true, favoriteAt: 5 }])).toBe(false);
    expect(bringsMarks([starter], [starter, recipe({ favorite: true })])).toBe(false);
    const other = recipe();
    expect(bringsMarks([starter, other], [{ ...starter, cookedCount: 2 }, other])).toBe(true);
  });

  it('טלפון חדש הוא טלפון שיש בו רק את מתכוני הפתיחה', () => {
    expect(isNewBook([starter])).toBe(true);
    for (const touched of [recipe(), { ...starter, updatedAt: 10 }, { ...starter, favorite: true }, { ...starter, cookedCount: 1 }]) expect(isNewBook([starter, touched])).toBe(false);
  });

  it('מתכון שרק עכשיו הוסיפה הוא שלה, גם בלי לב ובלי שום תיקון', () => {
    expect(isNewBook([starter, recipe({ favorite: false })])).toBe(false);
  });
});

describe('מה אומרים', () => {
  it('מתי נשלח העותק האחרון', () => {
    expect(lastCopyText(undefined, NOW)).toBe('עוד לא שלחת עותק');
    expect(lastCopyText(NOW - 3 * DAY, NOW)).toBe('עותק אחרון: לפני 3 ימים');
  });

  it('מה קרה בהחזרה', () => {
    expect(mergeText({ added: 3, updated: 0, kept: 12 })).toBe('נוספו 3 מתכונים, 12 כבר היו בספר');
    expect(mergeText({ added: 2, updated: 0, kept: 0 })).toBe('נוספו שני מתכונים');
    expect(mergeText({ added: 1, updated: 1, kept: 1 })).toBe('נוסף מתכון אחד, מתכון אחד התעדכן, אחד כבר היה בספר');
    expect(mergeText({ added: 0, updated: 2, kept: 0 })).toBe('2 התעדכנו');
    expect(mergeText({ added: 0, updated: 0, kept: 9 })).toBe('כל המתכונים מהעותק כבר בספר');
  });

  it('התצוגה לפני ההחזרה זהה למה שקורה בפועל', async () => {
    const app = await openApp();
    await app.openBook();
    await app.saveRecipe(recipe({ id: 'a', updatedAt: 5 }));
    await app.saveRecipe(recipe({ id: 'b', updatedAt: 5 }));
    const copy = [recipe({ id: 'a', updatedAt: 9 }), recipe({ id: 'b', updatedAt: 2 }), recipe({ id: 'c' })];
    const preview = previewMerge((await app.readBook()).recipes, copy);
    expect(preview).toEqual({ added: 1, updated: 1, kept: 1 });
    expect(await app.mergeRecipes(copy)).toEqual(preview);
  });
});

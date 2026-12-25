import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY, newPhone, openApp, PHOTO, recipe } from '../test/phone';
import { FIXTURES } from '../test/fixtures';
import { buildCopy, CopyError, copyName, copyReminder, lastCopyText, mergeText, parseCopy, previewMerge, readCopy } from './backup';
import type { Recipe } from '../types';

beforeEach(newPhone);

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
    expect(parseCopy(buildCopy([full, recipe({ id: 'b' })], NOW))).toEqual([full, recipe({ id: 'b' })]);
  });

  it('עותק שנשמר בגרסה הקודמת של האפליקציה עדיין נפתח', () => {
    const { categories: _, tags: _t, notes, ...rest } = full;
    const old = { app: 'my-kitchen', version: 1, exportedAt: '2026-09-01T10:00:00.000Z', recipes: [{ ...rest, category: 'soups', secretNotes: notes }] };
    expect(parseCopy(JSON.stringify(old, null, 2))).toEqual([{ ...full, categories: ['soups'], tags: [] }]);
    expect(parseCopy(JSON.stringify(old.recipes))).toHaveLength(1);
  });

  it('מה שהוא לא עותק מקבל הסבר פשוט', async () => {
    for (const bad of ['', 'שלום', '{', 'null', '7', '{}', '{"recipes":{}}', '[]', '{"recipes":[]}', '[1,null,"x",{"a":1}]']) {
      expect(() => parseCopy(bad), bad).toThrow(CopyError);
    }
    const huge = { size: 3e9, text: vi.fn() } as unknown as File;
    await expect(readCopy(huge)).rejects.toThrow(CopyError);
    expect(huge.text).not.toHaveBeenCalled();
  });

  it('מתכון שמופיע פעמיים נכנס פעם אחת, בגרסה החדשה', () => {
    const list = [recipe({ title: 'ישן', updatedAt: 1 }), recipe({ title: 'חדש', updatedAt: 3 }), recipe({ title: 'אמצע', updatedAt: 2 })];
    expect(parseCopy(JSON.stringify(list)).map((r) => r.title)).toEqual(['חדש']);
  });

  it('עותק זדוני לא משפיע על שום דבר חוץ מהמתכונים שבו', () => {
    const evil = `[{"title":"א","__proto__":{"polluted":true},"id":"__proto__"},{"title":"ב","id":"constructor","image":"javascript:alert(1)","source":{"url":"javascript:alert(1)"}}]`;
    const list = parseCopy(evil);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(list.map((r) => r.title)).toEqual(['א', 'ב']);
    expect(list.some((r) => r.id in {})).toBe(false);
    expect(list[1]).toMatchObject({ image: undefined, source: undefined });
  });

  it('השם שלו בעברית, עם תאריך', () => {
    expect(copyName(NOW)).toBe('המטבח של אמא 25.12.2026');
  });
});

describe('שליחה', () => {
  const phone = (share: () => Promise<void>, accepts = (_: string) => true) => {
    const spy = vi.fn(share);
    vi.stubGlobal('navigator', { canShare: ({ files }: { files: File[] }) => accepts(files[0].name), share: spy });
    return spy;
  };

  it('נרשמת רק כשהעותק באמת נשלח', async () => {
    const app = await openApp();
    phone(() => Promise.reject(new DOMException('', 'AbortError')));
    expect(await app.sendCopy([full], NOW)).toBe('cancelled');
    expect(await app.lastCopyAt()).toBeUndefined();
    phone(() => Promise.resolve());
    expect(await app.sendCopy([full], NOW)).toBe('sent');
    expect(await app.lastCopyAt()).toBe(NOW);
  });

  it('באנדרואיד, שלא משתף json, נשלח אותו תוכן כטקסט', async () => {
    const share = phone(() => Promise.resolve(), (name) => name.endsWith('.txt'));
    await (await openApp()).sendCopy([full], NOW);
    const [{ files }] = share.mock.calls[0] as unknown as [{ files: File[] }];
    expect(files[0].name).toBe('המטבח של אמא 25.12.2026.txt');
    expect(parseCopy(await files[0].text())).toEqual([full]);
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
  });
});

describe('מה אומרים', () => {
  it('מתי נשלח העותק האחרון', () => {
    expect(lastCopyText(undefined, NOW)).toBe('עוד לא שלחת עותק');
    expect(lastCopyText(NOW - 3 * DAY, NOW)).toBe('עותק אחרון: לפני 3 ימים');
  });

  it('מה קרה בהחזרה', () => {
    expect(mergeText({ added: 3, updated: 0, kept: 12 })).toBe('נוספו 3 מתכונים, 12 כבר היו בספר');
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

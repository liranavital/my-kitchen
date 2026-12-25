import { beforeEach, describe, expect, it, vi } from 'vitest';
import { breakStore, DAY, newPhone, openApp, PHOTO, recipe } from '../test/phone';
import { dayKey, daysToKeep } from './snapshots';

beforeEach(newPhone);

const START = new Date(2026, 5, 1, 12).getTime();
const images = async (app: Awaited<ReturnType<typeof openApp>>) => app.extraDb.run('images', 'readonly', (t) => app.ask(t.objectStore('images').getAllKeys()));

describe('סכנה 9: עותקים אוטומטיים', () => {
  it('עותק אחד ביום לכל היותר, ורק כשמשהו השתנה', async () => {
    const app = await openApp();
    await app.takeSnapshot([recipe()], START);
    await app.takeSnapshot([recipe(), recipe({ id: 'b' })], START + 1000);
    await app.takeSnapshot([recipe({ id: 'b' }), recipe()], START + DAY); // אותו תוכן, סדר אחר
    expect(await app.listSnapshots()).toEqual([{ day: '2026-06-01', at: START + 1000, count: 2 }]);
    await app.takeSnapshot([recipe({ favorite: false })], START + 2 * DAY);
    expect((await app.listSnapshots()).map((s) => s.day)).toEqual(['2026-06-03', '2026-06-01']);
  });

  it('מחזיר את המתכונים בדיוק כמו שהיו, עם התמונות', async () => {
    const book = [recipe({ image: PHOTO, tags: ['פרווה'], cookedCount: 2, lastCooked: 5 }), recipe({ id: 'b', image: undefined })];
    await (await openApp()).takeSnapshot(book, START);
    const app = await openApp();
    expect(await app.readSnapshot('2026-06-01')).toEqual([...book].sort((a, b) => (a.id < b.id ? -1 : 1)));
    expect(await app.readSnapshot('1999-01-01')).toEqual([]);
  });

  it('כל תמונה נשמרת פעם אחת, ומתפנה כשאף עותק לא צריך אותה', async () => {
    const app = await openApp();
    for (let d = 0; d < 40; d++) await app.takeSnapshot([recipe({ notes: `יום ${d}`, image: PHOTO }), recipe({ id: 'b', image: d < 5 ? `${PHOTO}AAAA` : undefined })], START + d * DAY);
    expect((await app.listSnapshots()).length).toBeLessThanOrEqual(9);
    expect(await images(app)).toHaveLength(1);
  });

  it('ספר ריק לא דוחק עותק אמיתי', async () => {
    const app = await openApp();
    await app.takeSnapshot([recipe()], START);
    await app.takeSnapshot([], START + 1000);
    expect(await app.listSnapshots()).toMatchObject([{ count: 1 }]);
  });

  it('כשאין מקום, העותקים הקודמים נשארים והספר לא מושפע', async () => {
    const app = await openApp();
    await app.openBook();
    await app.takeSnapshot([recipe()], START);
    breakStore('images', 'put');
    await expect(app.takeSnapshot([recipe({ image: PHOTO })], START + DAY)).rejects.toThrow();
    await app.saveRecipe(recipe());
    vi.restoreAllMocks();
    expect((await app.listSnapshots()).map((s) => s.day)).toEqual(['2026-06-01']);
  });

  it('כשמפנים מקום למה שהיא כתבה, גם התמונות של העותקים מתפנות', async () => {
    const app = await openApp();
    await app.openBook();
    await app.takeSnapshot([recipe({ image: PHOTO })], START);
    breakStore('recipes', 'put', { times: 1 });
    await app.saveRecipe(recipe());
    expect(await images(app)).toEqual([]); // הן הדבר הכבד. בלעדיהן לא התפנה כלום
  });
});

describe('daysToKeep', () => {
  it('שבעה אחרונים ועוד אחד לשבוע, גם אחרי חודשים של שינויים יומיים', () => {
    let kept: string[] = [];
    for (let d = 0; d < 120; d++) {
      const today = dayKey(START + d * DAY);
      kept = daysToKeep([...kept, today]);
      const age = (day: string) => Math.round((Date.parse(today) - Date.parse(day)) / DAY);
      expect(kept.slice(0, 7).map(age)).toEqual(Array.from({ length: Math.min(d + 1, 7) }, (_, i) => i));
      if (d >= 21) {
        expect(kept).toHaveLength(9);
        expect(age(kept[8])).toBeGreaterThanOrEqual(13);
        expect(age(kept[8])).toBeLessThanOrEqual(21);
      }
    }
  });
});

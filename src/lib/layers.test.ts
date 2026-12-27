import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type State = { d?: number; layers?: number } | null;

/** היסטוריה של דפדפן: go חוזר מיד, והתחנה מתחלפת רק אחר כך, עם הודעת popstate */
class FakeHistory {
  entries: { state: State; hash: string }[] = [{ state: null, hash: '#/' }];
  at = 0;
  listeners = new Set<() => void>();
  get state() {
    return this.entries[this.at].state;
  }
  get hash() {
    return this.entries[this.at].hash;
  }
  pushState(state: State, _: string, hash = this.hash) {
    this.entries = [...this.entries.slice(0, this.at + 1), { state, hash }];
    this.at++;
  }
  go(by: number) {
    setTimeout(() => {
      this.at = Math.max(0, this.at + by);
      this.listeners.forEach((l) => l());
    }, 5);
  }
}

let history: FakeHistory;
let layers: typeof import('./layers');
const settled = () => vi.advanceTimersByTimeAsync(100);
const stops = () => history.state?.layers ?? 0;
/** חלון שנסגר בחזרה, כמו Sheet */
const open = (canClose = () => true) => {
  const sheet = { shown: true, close: () => undefined as void };
  const drop = layers.openLayer(() => {
    if (!canClose()) return false;
    sheet.shown = false;
    return true;
  });
  sheet.close = () => {
    sheet.shown = false;
    drop();
  };
  return sheet;
};

beforeEach(async () => {
  vi.useFakeTimers();
  history = new FakeHistory();
  vi.stubGlobal('history', history);
  vi.stubGlobal('window', {
    setTimeout,
    addEventListener: (_: string, l: () => void) => history.listeners.add(l),
    removeEventListener: (_: string, l: () => void) => history.listeners.delete(l),
  });
  vi.resetModules();
  layers = await import('./layers');
  layers.watchLayers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('חלון פתוח הוא תחנה בהיסטוריה', () => {
  it('חזרה של הטלפון סוגרת את החלון ונשארת במסך', async () => {
    history.pushState({ d: 1 }, '', '#/recipe/1');
    const sheet = open();
    expect(stops()).toBe(1);
    history.go(-1);
    await settled();
    expect(sheet.shown).toBe(false);
    expect(history.hash).toBe('#/recipe/1');
  });

  it('סגירה בכפתור לא משאירה תחנה ריקה, שהייתה בולעת את החזרה הבאה', async () => {
    history.pushState({ d: 1 }, '', '#/recipe/1');
    open().close();
    await settled();
    expect(stops()).toBe(0);
    history.go(-1);
    await settled();
    expect(history.hash).toBe('#/');
  });

  it('חלון אחד נסגר ואחר נפתח במקומו: תחנה אחת', async () => {
    const first = open();
    first.close();
    const second = open();
    await settled();
    expect([stops(), second.shown]).toEqual([1, true]);
  });

  it('באמצע שמירה אסור לסגור: החלון נשאר, וגם התחנה שלו', async () => {
    let busy = true;
    const sheet = open(() => !busy);
    history.go(-1);
    await settled();
    expect([sheet.shown, stops()]).toEqual([true, 1]);
    busy = false;
    history.go(-1);
    await settled();
    expect([sheet.shown, stops()]).toEqual([false, 0]);
  });

  it('מעבר למסך אחר מתוך חלון קורה רק אחרי שהתחנה שלו ירדה', async () => {
    const sheet = open();
    let from: number | undefined;
    layers.withoutLayers(() => (from = stops()));
    sheet.close();
    expect(from).toBeUndefined();
    await settled();
    expect(from).toBe(0);
  });

  it('מסך שנפל כשהיה מעליו חלון: אחרי שהתחנה ירדה שום דבר לא נחשב פתוח', async () => {
    const sheet = open();
    expect(layers.hasLayers()).toBe(true);
    // המסך נופל בבת אחת: החלון נסגר, ואין מי שיפסיק להקשיב לפני שהחזרה שלו מגיעה
    expect(layers.watchLayers()).toBeUndefined();
    sheet.close();
    await settled();
    expect(stops()).toBe(0);
    expect(layers.hasLayers()).toBe(false);
  });

  it('בלי חלון פתוח עוברים מיד', () => {
    const run = vi.fn();
    layers.withoutLayers(run);
    expect(run).toHaveBeenCalledOnce();
  });

  it('רענון של הדף כשחלון היה פתוח: התחנה הישנה יורדת לבד', async () => {
    history.pushState({ d: 1, layers: 1 }, '');
    vi.resetModules();
    history.listeners.clear();
    (await import('./layers')).watchLayers();
    await settled();
    expect(stops()).toBe(0);
  });

  it('כל רצף של פתיחות, סגירות, חזרות ומעברים נגמר מסודר', async () => {
    for (let seed = 1; seed <= 60; seed++) {
      let s = seed;
      const random = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      let sheets: ReturnType<typeof open>[] = [];
      for (let i = 0; i < 40; i++) {
        const dice = random();
        sheets = sheets.filter((x) => x.shown);
        if (dice < 0.35 && sheets.length < 3) sheets.push(open());
        else if (dice < 0.6) sheets.at(-1)?.close();
        else if (dice < 0.8 && history.at > 0) history.go(-1);
        else if (dice < 0.9) {
          layers.withoutLayers(() => {
            history.pushState({ d: i }, '', `#/${seed}/${i}`);
            sheets.forEach((x) => x.shown && x.close()); // המסך הקודם יורד, וכל חלון שלו איתו
          });
        }
        if (random() < 0.5) await settled();
      }
      await settled();
      await settled();
      expect(stops(), `זרע ${seed}`).toBe(sheets.filter((x) => x.shown).length);
      sheets.forEach((x) => x.close());
      await settled();
    }
  });
});

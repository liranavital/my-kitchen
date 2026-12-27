import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isAway, share, watchAway } from './away';
import { canRefresh } from './canRefresh';

class FakeInput {
  constructor(readonly type: string) {}
}
type Handler = (e: { target: unknown }) => void;
let handlers: Record<string, Handler>;
const fire = (name: string, target: unknown = null) => handlers[name]({ target });
const phone = { getItem: () => null };
const may = () => canRefresh('#/settings', phone, null, isAway());

beforeEach(() => {
  handlers = {};
  vi.stubGlobal('HTMLInputElement', FakeInput);
  vi.stubGlobal('document', { addEventListener: (name: string, run: Handler) => (handlers[name] = run) });
  watchAway();
  fire('pointerdown');
});

describe('חלון של הטלפון פתוח מעל הספר', () => {
  it.each(['change', 'cancel'])('בורר תמונות: אין רענון עד שהוא נסגר (%s)', (done) => {
    const picker = new FakeInput('file');
    expect(may()).toBe(true);
    fire('click', picker);
    expect(may()).toBe(false);
    fire(done, picker);
    expect(may()).toBe(true);
  });
  it('לחיצה על שדה אחר או שינוי בו הם לא בורר', () => {
    fire('click', new FakeInput('checkbox'));
    expect(isAway()).toBe(false);
    fire('click', new FakeInput('file'));
    fire('change', new FakeInput('checkbox'));
    expect(isAway()).toBe(true);
  });
  it('אייפון ישן לא מודיע שהתחרטה: הנגיעה הבאה בספר אומרת שהיא חזרה', () => {
    fire('click', new FakeInput('file'));
    fire('pointerdown');
    expect(may()).toBe(true);
  });
  it('נגיעה לפני שחלון השליחה עלה לא מבטלת אותו, ונגיעה אחרי שחזרה כן', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { share: () => new Promise<void>(() => undefined) });
    void share({ text: 'א' });
    vi.advanceTimersByTime(300);
    fire('pointerdown');
    expect(may()).toBe(false);
    vi.advanceTimersByTime(5000);
    fire('pointerdown');
    expect(may()).toBe(true);
    vi.useRealTimers();
  });
  it('שליחה: אין רענון עד שהיא נגמרת, גם כשהיא מתחרטת', async () => {
    let end = { ok: () => undefined as void, no: (_: Error) => undefined as void };
    const sent: ShareData[] = [];
    vi.stubGlobal('navigator', { share: (data: ShareData) => (sent.push(data), new Promise<void>((ok, no) => (end = { ok, no }))) });
    const first = share({ text: 'א' });
    // מיד, בתוך הלחיצה: אחרי המתנה הטלפון כבר לא מרשה
    expect(sent).toEqual([{ text: 'א' }]);
    expect(may()).toBe(false);
    end.ok();
    await first;
    expect(may()).toBe(true);
    const second = share({ text: 'ב' });
    expect(may()).toBe(false);
    end.no(new DOMException('changed her mind', 'AbortError'));
    await expect(second).rejects.toMatchObject({ name: 'AbortError' });
    expect(may()).toBe(true);
  });
});

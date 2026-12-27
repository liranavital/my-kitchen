import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCAN_ERRORS, ScanError, scanImages, scanStatus, scanToDraft, setFamilyCode, type ScannedRecipe } from './scanClient';

const scanned: ScannedRecipe = { readable: true, title: 'עוגת גבינה', category: 'desserts', servings: null, prepMinutes: null, cookMinutes: 50, from: 'סבתא רחל', ingredients: ['4 ביצים'], steps: ['אופים'], notes: '', uncertain: ['170'] };
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
const image = [{ media_type: 'image/jpeg', data: 'AA==' }];

beforeEach(() => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('localStorage', store());
  vi.stubGlobal('sessionStorage', store());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('scanImages', () => {
  it('returns the recipe that was read', async () => {
    vi.stubGlobal('fetch', reply({ recipe: scanned }));
    expect(await scanImages(image)).toEqual(scanned);
  });

  it('she sees simple words, and the developer gets the reason', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const [code, status] of [['bad_key', 503], ['no_credit', 402], ['not_configured', 503]] as const) {
      vi.stubGlobal('fetch', reply({ error: code }, status));
      const err = await scanImages(image).catch((e) => e);
      expect(err).toBeInstanceOf(ScanError);
      expect(err.message).toContain('הצילום לא זמין כרגע');
      expect(warn).toHaveBeenLastCalledWith(expect.any(String), code);
    }
    for (const text of Object.values(SCAN_ERRORS)) expect(text).not.toMatch(/[a-z]|מפתח|קרדיט|קובץ|שגיאה|סריקה|שרת/i);
  });
});

describe('כשהצילום לא מגיע לשרת', () => {
  const failure = () => scanImages(image).catch((e: ScanError) => e as ScanError);
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));

  it('בלי אינטרנט אומרים את זה, ולא מנסים לשלוח', async () => {
    const fetch = reply({ recipe: scanned });
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('navigator', { onLine: false });
    expect((await failure()) as ScanError).toMatchObject({ code: 'offline' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('חיבור שנקטע באמצע הוא גם "אין אינטרנט"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Load failed'))));
    expect(await failure()).toMatchObject({ code: 'offline', message: SCAN_ERRORS.offline });
  });
  it('שרת בלי צילום, ותשובה שהיא דף במקום מתכון', async () => {
    vi.stubGlobal('fetch', reply({}, 404));
    expect(await failure()).toMatchObject({ code: 'not_configured' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { status: 502 })));
    expect(((await failure()) as ScanError).message).toBe(SCAN_ERRORS.failed);
  });
});

describe('שרת שלא עונה', () => {
  /** כמו fetch אמיתי: מחכה לתמיד, עד שמבטלים */
  const stuck = vi.fn((_: string, init: RequestInit) => new Promise<Response>((_ok, no) => init.signal!.addEventListener('abort', () => no(init.signal!.reason as Error))));

  it('הצילום לא מחכה לנצח, והיא יכולה לנסות שוב', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', stuck);
    expect(await scanImages(image, 20).catch((e: ScanError) => e)).toMatchObject({ code: 'failed', message: SCAN_ERRORS.failed });
  });
  it('מסך ההוספה נשאר בלי כפתור הצילום, ובפעם הבאה שואלים שוב', async () => {
    vi.stubGlobal('fetch', stuck);
    expect(await scanStatus(20)).toEqual({ enabled: false, needsCode: false });
    vi.stubGlobal('fetch', reply({ enabled: true, needsCode: true }));
    expect(await scanStatus()).toMatchObject({ enabled: true });
  });
});

describe('scanStatus', () => {
  it('is off when the server does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError())));
    expect(await scanStatus()).toEqual({ enabled: false, needsCode: false });
    vi.stubGlobal('fetch', reply({ enabled: true, needsCode: true }));
    expect(await scanStatus()).toEqual({ enabled: true, needsCode: true });
  });
});

describe('זיכרון פגום או מלא', () => {
  it('תשובה שמורה שלא נקראת לא מפילה את מסך ההוספה', async () => {
    for (const saved of ['{', 'null', '5', '[]', '{"enabled":"כן"}']) {
      sessionStorage.setItem('mk:scanStatus', saved);
      vi.stubGlobal('fetch', reply({ enabled: true }));
      expect(await scanStatus(), saved).toEqual({ enabled: true, needsCode: false });
    }
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError())));
    expect(await scanStatus()).toEqual({ enabled: true, needsCode: false });
  });
  it('כשאין מקום לשמור, הצילום עדיין זמין', async () => {
    const full = { getItem: () => null, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
    vi.stubGlobal('sessionStorage', full);
    vi.stubGlobal('localStorage', full);
    vi.stubGlobal('fetch', reply({ enabled: true, needsCode: true }));
    expect(await scanStatus()).toEqual({ enabled: true, needsCode: true });
    expect(() => setFamilyCode('חלה')).not.toThrow();
  });
});

describe('scanToDraft', () => {
  it('keeps what was read, with the photo and the words to check', () => {
    expect(scanToDraft(scanned, 'data:image/jpeg;base64,AA')).toMatchObject({ title: 'עוגת גבינה', categories: ['desserts'], from: 'סבתא רחל', cookMinutes: 50, servings: undefined, uncertain: ['170'], image: 'data:image/jpeg;base64,AA' });
  });
});

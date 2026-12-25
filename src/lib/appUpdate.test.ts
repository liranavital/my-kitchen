import { beforeEach, expect, it, vi } from 'vitest';

type Options = { onNeedRefresh: () => void; onNeedReload: () => void; onRegisteredSW: (url: string, app: unknown) => void };
let sw: Options;
const update = vi.fn(async () => undefined);
const check = vi.fn(async () => undefined);
const reload = vi.fn();
let allowed: boolean;
vi.mock('virtual:pwa-register', () => ({ registerSW: (o: Options) => ((sw = o), update) }));
vi.mock('./canRefresh', () => ({ canRefresh: () => allowed }));

const page = { visibilityState: 'visible', listener: () => undefined as void, addEventListener: (_: string, l: () => void) => void (page.listener = l) };
const turn = (state: 'visible' | 'hidden') => {
  page.visibilityState = state;
  page.listener();
};

beforeEach(async () => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: 0 });
  allowed = true;
  page.visibilityState = 'visible';
  vi.stubGlobal('document', page);
  vi.stubGlobal('location', { reload });
  (await import('./appUpdate')).keepUpdated();
  sw.onRegisteredSW('/sw.js', { update: check });
});

it('גרסה חדשה מחכה עד שהאפליקציה מוסתרת', () => {
  sw.onNeedRefresh();
  expect(update).not.toHaveBeenCalled();
  turn('hidden');
  expect(update).toHaveBeenCalledOnce();
});

it('באמצע כתיבה, בישול או טיימר היא ממשיכה לחכות', () => {
  sw.onNeedRefresh();
  allowed = false;
  turn('hidden');
  expect(update).not.toHaveBeenCalled();
  allowed = true;
  turn('visible');
  turn('hidden');
  expect(update).toHaveBeenCalledOnce();
});

it('חלון אחר כבר עבר לגרסה החדשה: נטענים מחדש, וגם זה רק כשלא רואים', () => {
  sw.onNeedReload();
  expect(reload).not.toHaveBeenCalled();
  turn('hidden');
  expect(reload).toHaveBeenCalledOnce();
});

it('בלי גרסה חדשה לא קורה כלום', () => {
  turn('hidden');
  expect(update).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

it('אפליקציה שנשארה פתוחה בודקת אם יש חדש, לכל היותר פעם בשעה', () => {
  turn('visible');
  expect(check).not.toHaveBeenCalled();
  vi.setSystemTime(61 * 60 * 1000);
  turn('visible');
  turn('visible');
  expect(check).toHaveBeenCalledOnce();
});

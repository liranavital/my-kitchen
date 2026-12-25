import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** דפדפן שמציע התקנה, כמו Chrome באנדרואיד */
const offer = (outcome: 'accepted' | 'dismissed') =>
  Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => undefined), userChoice: Promise.resolve({ outcome }) });
let win: EventTarget & { matchMedia?: (q: string) => { matches: boolean } };

beforeEach(() => {
  vi.resetModules();
  win = new EventTarget();
  vi.stubGlobal('window', win);
});
afterEach(() => vi.unstubAllGlobals());

describe('כפתור ההתקנה', () => {
  it('מופיע רק כשהדפדפן מציע, ונעלם אחרי שהיא עונה', async () => {
    const { canPromptInstall, onInstallChange, promptInstall } = await import('./install');
    const changed = vi.fn();
    onInstallChange(changed);
    expect(canPromptInstall()).toBe(false);
    expect(await promptInstall()).toBe(false);

    const event = offer('accepted');
    win.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true); // בלי זה הדפדפן מקפיץ חלון משלו
    expect(canPromptInstall()).toBe(true);
    expect(await promptInstall()).toBe(true);
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(canPromptInstall()).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });
  it('סירבה? לא מודיעים שהותקן. והתקינה מהתפריט? הכפתור נעלם', async () => {
    const { canPromptInstall, onInstallChange, promptInstall } = await import('./install');
    win.dispatchEvent(offer('dismissed'));
    expect(await promptInstall()).toBe(false);
    const changed = vi.fn();
    const stop = onInstallChange(changed);
    win.dispatchEvent(offer('accepted'));
    win.dispatchEvent(new Event('appinstalled'));
    expect(canPromptInstall()).toBe(false);
    stop();
    win.dispatchEvent(offer('accepted'));
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

describe('איזה טלפון זה', () => {
  it('אייפד שמציג את עצמו כמק הוא עדיין אייפד', async () => {
    const { isIOS } = await import('./install');
    const is = (userAgent: string, maxTouchPoints = 0) => {
      vi.stubGlobal('navigator', { userAgent, maxTouchPoints });
      return isIOS();
    };
    expect(is('Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X)', 5)).toBe(true);
    expect(is('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(is('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(false);
    expect(is('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe(false);
  });
  it('יודעים אם נפתחה ממסך הבית, גם באייפון', async () => {
    const { isStandalone } = await import('./install');
    vi.stubGlobal('navigator', {});
    win.matchMedia = () => ({ matches: false });
    expect(isStandalone()).toBe(false);
    vi.stubGlobal('navigator', { standalone: true });
    expect(isStandalone()).toBe(true);
    vi.stubGlobal('navigator', {});
    win.matchMedia = () => ({ matches: true });
    expect(isStandalone()).toBe(true);
  });
});

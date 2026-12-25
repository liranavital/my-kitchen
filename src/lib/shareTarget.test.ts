import { afterEach, describe, expect, it, vi } from 'vitest';
import { receiveShare, sharedText, takeShared } from './shareTarget';

const query = (p: Record<string, string>) => `?${new URLSearchParams(p)}`;

describe('sharedText', () => {
  it('joins what was shared, without repeating the link', () => {
    expect(sharedText(query({ shareTitle: 'מרק כתום', shareText: 'https://a-example.com/x' }))).toBe('מרק כתום\nhttps://a-example.com/x');
    expect(sharedText(query({ shareText: 'תראי https://a-example.com/x', shareUrl: 'https://a-example.com/x' }))).toBe('תראי https://a-example.com/x');
    expect(sharedText(query({ shareText: 'אותו דבר', shareUrl: 'אותו דבר' }))).toBe('אותו דבר');
  });
  it('a normal opening of the app is not a share', () => {
    for (const s of ['', '?utm_source=x', query({ shareText: '  ' })]) expect(sharedText(s)).toBeNull();
  });
});

describe('receiveShare', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('moves to the add screen, cleans the address, and gives the text only once', () => {
    const store = new Map<string, string>();
    const replaceState = vi.fn();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
    vi.stubGlobal('history', { replaceState });
    vi.stubGlobal('location', { pathname: '/', search: '' });
    receiveShare();
    expect(replaceState).not.toHaveBeenCalled();
    vi.stubGlobal('location', { pathname: '/', search: query({ shareText: 'https://a-example.com/x' }) });
    receiveShare();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/#/add');
    expect(takeShared()).toBe('https://a-example.com/x');
    expect(takeShared()).toBeNull();
  });
  it('כשאין איפה לשמור, מה ששותף עדיין מגיע למסך ההוספה', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => null, removeItem: () => undefined, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } });
    vi.stubGlobal('history', { replaceState: vi.fn() });
    vi.stubGlobal('location', { pathname: '/', search: query({ shareText: 'מרק' }) });
    receiveShare();
    expect(takeShared()).toBe('מרק');
    expect(takeShared()).toBeNull();
  });
});

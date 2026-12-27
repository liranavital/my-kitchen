import { describe, expect, it } from 'vitest';
import { canRefresh } from './canRefresh';

const phone = (timers: string | null = null) => ({ getItem: (k: string) => (k === 'mk:timers' ? timers : null) });
const typing = { matches: () => true } as unknown as Element;

describe('מתי מותר לאפליקציה להתחלף לגרסה חדשה', () => {
  it('במסכים שרק קוראים בהם', () => {
    for (const hash of ['', '#/', '#/what', '#/shopping', '#/recipe/a', '#/category/soups']) expect(canRefresh(hash, phone(), null, false), hash).toBe(true);
    expect(canRefresh('#/', phone('[]'), null, false)).toBe(true);
  });
  it('לא באמצע כתיבה, בישול, או מתכון שהגיע ממישהו', () => {
    for (const hash of ['#/new/d1', '#/recipe/a/edit', '#/recipe/a/cook', '#/import/xyz']) expect(canRefresh(hash, phone(), null, false), hash).toBe(false);
  });
  it('לא כשהיא מקלידה, ולא כשיש טיימר', () => {
    expect(canRefresh('#/recipe/a', phone(), typing, false)).toBe(false);
    expect(canRefresh('#/', phone('[{"id":"1"}]'), null, false)).toBe(false);
  });
  it('לא כשחלון פתוח מעל מסך שמותר בו', () => {
    expect(canRefresh('#/settings', phone(), null, true)).toBe(false);
  });
});

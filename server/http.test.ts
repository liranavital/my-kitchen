import { describe, expect, it } from 'vitest';
import { fromOurApp, json } from './http';

const ask = (headers: Record<string, string>) => fromOurApp(new Request('https://book.example/api/import', { headers }));

describe('רק האפליקציה עצמה משתמשת בשרת', () => {
  it('האפליקציה, וכתובת שהוקלדה', () => {
    expect(ask({ 'sec-fetch-site': 'same-origin', origin: 'https://book.example' })).toBe(true);
    expect(ask({ 'sec-fetch-site': 'none' })).toBe(true);
    expect(ask({})).toBe(true);
  });

  it('אתר אחר לא', () => {
    expect(ask({ 'sec-fetch-site': 'cross-site' })).toBe(false);
    expect(ask({ 'sec-fetch-site': 'same-site' })).toBe(false);
    expect(ask({ origin: 'https://other.example' })).toBe(false);
    expect(ask({ origin: 'null' })).toBe(false);
  });
});

it('תשובה בעברית, שלא נשמרת בדרך ולא נקראת כמשהו אחר', async () => {
  const response = json({ error: 'לא מצאתי' }, 404);
  expect([response.status, response.headers.get('cache-control'), response.headers.get('x-content-type-options')]).toEqual([404, 'no-store', 'nosniff']);
  expect(response.headers.get('content-type')).toContain('charset=utf-8');
  expect(await response.json()).toEqual({ error: 'לא מצאתי' });
});

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import Anthropic from '@anthropic-ai/sdk';
import { CATEGORIES } from '../src/types';
import { onRequestGet } from '../functions/api/scan';
import { MAX_IMAGES, MODEL, scanRecipe, ScannedRecipeSchema, validateImages, type ScanEnv } from './scanRecipe';

// שרת מקומי שמחקה את /v1/messages – בודקים את הבקשה האמיתית שה-SDK שולח
let server: Server;
let baseURL = '';
let lastRequest: { headers: Record<string, string | string[] | undefined>; body: any } | null = null;
let reply: { status: number; body: unknown } = { status: 200, body: {} };

const message = (payload: unknown, stop_reason = 'end_turn') => ({
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  model: MODEL,
  content: stop_reason === 'refusal' ? [] : [{ type: 'text', text: JSON.stringify(payload) }],
  stop_reason,
  stop_sequence: null,
  usage: { input_tokens: 1500, output_tokens: 400 },
});

const recipe = {
  readable: true,
  title: 'עוגת גבינה של סבתא',
  category: 'desserts',
  servings: 10,
  prepMinutes: null,
  cookMinutes: 50,
  from: 'סבתא רחל',
  ingredients: ['500 גרם גבינה לבנה', '4 ביצים', 'חצי כוס סוכר'],
  steps: ['מערבבים הכל', 'אופים 50 דקות ב-170 מעלות'],
  notes: 'לא לפתוח את התנור!',
  uncertain: ['170'],
};

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      lastRequest = { headers: req.headers, body: JSON.parse(raw) };
      res.writeHead(reply.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  lastRequest = null;
  reply = { status: 200, body: message(recipe) };
});

const client = () => new Anthropic({ apiKey: 'test-key', baseURL, maxRetries: 0 });
const img = { media_type: 'image/jpeg', data: 'aGVsbG8=' };
const CODE = 'קציצות של שישי';
const ENV = { ANTHROPIC_API_KEY: 'test-key', SCAN_CODE: CODE };

describe('validateImages', () => {
  it('accepts 1-4 valid images and rejects the rest', () => {
    expect(validateImages({ images: [img] })).toHaveProperty('images');
    expect(validateImages({ images: [] })).toEqual({ error: 'bad_request' });
    expect(validateImages({ images: Array(MAX_IMAGES + 1).fill(img) })).toEqual({ error: 'bad_request' });
    expect(validateImages({ images: [{ media_type: 'application/pdf', data: 'aGVsbG8=' }] })).toEqual({ error: 'bad_request' });
    expect(validateImages({ images: [{ media_type: 'image/png', data: 'not base64!!' }] })).toEqual({ error: 'bad_request' });
    expect(validateImages({ images: [{ media_type: 'image/png', data: 'abc' }] })).toEqual({ error: 'bad_request' });
    expect(validateImages({ images: [{ media_type: 'image/png', data: 'A'.repeat(21 * 1024 * 1024) }] })).toEqual({ error: 'too_large' });
  });
});

it('ארבעה דפים כבדים עוברים יחד, ומה שהוא לא תמונה נעצר לפני שמשלמים עליו', () => {
  const page = { ...img, data: 'A'.repeat(4.5 * 1024 * 1024) };
  expect(validateImages({ images: Array(4).fill(page) })).toHaveProperty('images.length', 4);
  // כל אחת בגודל סביר, ויחד יותר מדי
  expect(validateImages({ images: Array(4).fill({ ...img, data: 'A'.repeat(5.5 * 1024 * 1024) }) })).toEqual({ error: 'too_large' });
  for (const bad of [null, {}, { images: 'aGVsbG8=' }, { images: [null] }, { images: [{ ...img, data: 5 }] }, { images: [{ ...img, data: '' }] }, { images: [{ ...img, data: `${'A'.repeat(8000)}!!!!` }] }, { images: [img, { ...img, data: '<b>x' }] }])
    expect(validateImages(bad), JSON.stringify(bad)?.slice(0, 60)).toEqual({ error: 'bad_request' });
});

describe('scanRecipe', () => {
  it('is disabled until an API key is configured', async () => {
    expect(await scanRecipe({ images: [img] }, null, {})).toEqual({ ok: false, status: 503, error: 'not_configured' });
  });

  it('מפתח בלי מילת קוד, או מילת קוד בלי מפתח: סגור, ושום דבר לא נשלח', async () => {
    for (const env of [{ ANTHROPIC_API_KEY: 'k' }, { ANTHROPIC_API_KEY: 'k', SCAN_CODE: '' }, { ANTHROPIC_API_KEY: 'k', SCAN_CODE: '  ' }, { SCAN_CODE: CODE }])
      for (const code of [null, '', '  ', CODE]) expect(await scanRecipe({ images: [img] }, code, env, client()), JSON.stringify([env, code])).toEqual({ ok: false, status: 503, error: 'not_configured' });
    expect(lastRequest).toBeNull();
  });

  it('הטלפון מציג את הצילום רק כשיש גם מפתח וגם מילת קוד', async () => {
    const status = async (env: ScanEnv) => (await onRequestGet({ env } as Parameters<typeof onRequestGet>[0])).json();
    expect(await status(ENV)).toEqual({ enabled: true, needsCode: true });
    for (const env of [{}, { ANTHROPIC_API_KEY: 'k' }, { SCAN_CODE: CODE }, { ANTHROPIC_API_KEY: 'k', SCAN_CODE: ' ' }]) expect(await status(env)).toMatchObject({ enabled: false });
  });

  it('תשובה שנקטעה או שלא במבנה שביקשנו היא תקלה רגילה, ולא מתכון חלקי', async () => {
    const cut = (text: string, stop_reason: string) => ({ ...message(null), content: [{ type: 'text', text }], stop_reason });
    const whole = JSON.stringify(recipe);
    for (const body of [cut(whole.slice(0, 90), 'max_tokens'), cut(whole.slice(0, 90), 'end_turn'), cut(whole, 'schema_enforcement_failed'), cut('{"readable":true}', 'end_turn'), { ...message(null), content: [] }]) {
      reply = { status: 200, body };
      expect(await scanRecipe({ images: [img] }, CODE, ENV, client()), body.stop_reason).toEqual({ ok: false, status: 502, error: 'failed' });
    }
    // סירוב באמצע: מה שכבר נכתב לא נחשב
    reply = { status: 200, body: cut(whole.slice(0, 90), 'refusal') };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toEqual({ ok: false, status: 422, error: 'refused' });
  });

  it('requires the family code when one is set', async () => {
    const env = { ANTHROPIC_API_KEY: 'k', SCAN_CODE: 'חלה123' };
    expect(await scanRecipe({ images: [img] }, 'wrong', env)).toEqual({ ok: false, status: 401, error: 'bad_code' });
    expect(await scanRecipe({ images: [img] }, null, env)).toEqual({ ok: false, status: 401, error: 'bad_code' });
    expect(lastRequest).toBeNull(); // לא שולחים כלום ל-API בלי קוד נכון
  });

  it('sends the images to Claude with structured output and fallbacks, and returns the recipe', async () => {
    const result = await scanRecipe({ images: [img, { media_type: 'image/png', data: 'd29ybGQ=' }] }, CODE, ENV, client());
    expect(result).toEqual({ ok: true, recipe });
    const body = lastRequest!.body;
    expect(body.model).toBe('claude-opus-5-6');
    expect(body.fallbacks).toBe('default');
    expect(String(lastRequest!.headers['anthropic-beta'])).toContain('server-side-fallback-2026-07-01');
    expect(body.output_config.effort).toBe('medium');
    expect(body.output_config.format.type).toBe('json_schema');
    expect(body.thinking).toBeUndefined();
    expect(body.messages[0].content.map((c: { type: string }) => c.type)).toEqual(['image', 'image', 'text']);
    expect(body.messages[0].content[1].source).toEqual({ type: 'base64', media_type: 'image/png', data: 'd29ybGQ=' });
  });

  it('מכיר את כל הקטגוריות שבספר, גם בהסבר, כדי שתוספת לא תיכנס כמנה עיקרית', async () => {
    const ids = CATEGORIES.map((c) => c.id);
    expect([...ScannedRecipeSchema.shape.category.options].sort()).toEqual([...ids].sort());
    await scanRecipe({ images: [img] }, CODE, ENV, client());
    const sent = JSON.stringify(lastRequest!.body.system);
    for (const id of ids) expect(sent).toMatch(new RegExp(`category: .*\\b${id}\\b`));
  });

  it('reports a refusal and an unreadable photo', async () => {
    reply = { status: 200, body: message(null, 'refusal') };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toMatchObject({ ok: false, error: 'refused' });
    reply = { status: 200, body: message({ ...recipe, readable: false, ingredients: [], steps: [] }) };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toMatchObject({ ok: false, status: 422, error: 'unreadable' });
  });

  it('maps API errors to friendly codes', async () => {
    reply = { status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toMatchObject({ error: 'bad_key' });
    reply = { status: 429, body: { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } } };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toMatchObject({ status: 429, error: 'busy' });
    reply = { status: 400, body: { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } } };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toMatchObject({ status: 402, error: 'no_credit' });
  });

  it('כרטיס עם מצרכים בלבד, או עם הכנה בלבד, הוא מתכון. כרטיס ריק לא', async () => {
    const scan = async (over: object) => {
      reply = { status: 200, body: message({ ...recipe, ...over }) };
      return scanRecipe({ images: [img] }, CODE, ENV, client());
    };
    expect(await scan({ steps: [] })).toEqual({ ok: true, recipe: { ...recipe, steps: [] } });
    expect(await scan({ ingredients: [] })).toEqual({ ok: true, recipe: { ...recipe, ingredients: [] } });
    expect(await scan({ ingredients: [], steps: [] })).toEqual({ ok: false, status: 422, error: 'unreadable' });
    expect(await scan({ readable: false })).toEqual({ ok: false, status: 422, error: 'unreadable' });
  });

  it('תמונות שלא מתאימות נעצרות כאן, ולא נשלחות', async () => {
    expect(await scanRecipe({ images: [] }, CODE, ENV, client())).toEqual({ ok: false, status: 400, error: 'bad_request' });
    expect(await scanRecipe({ images: [{ ...img, data: 'A'.repeat(21 * 1024 * 1024) }] }, CODE, ENV, client())).toEqual({ ok: false, status: 413, error: 'too_large' });
    expect(lastRequest).toBeNull();
  });

  it.each([
    [403, 'permission_error', 'no access', 503, 'bad_key'],
    [400, 'invalid_request_error', 'You have reached your specified API usage limits: monthly spend limit', 402, 'no_credit'],
    [400, 'invalid_request_error', 'You have reached your specified usage limit', 402, 'no_credit'],
    [402, 'billing_error', 'There is an issue with your billing', 402, 'no_credit'],
    [400, 'invalid_request_error', 'image could not be processed', 400, 'bad_request'],
    [529, 'overloaded_error', 'Overloaded', 503, 'busy'],
    [404, 'not_found_error', 'model', 502, 'failed'],
  ])('תקלה %i (%s: %s)', async (from, type, text, status, error) => {
    reply = { status: from, body: { type: 'error', error: { type, message: text } } };
    expect(await scanRecipe({ images: [img] }, CODE, ENV, client())).toEqual({ ok: false, status, error });
  });
});

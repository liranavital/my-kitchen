/// <reference types="@cloudflare/workers-types" />
/**
 * Cloudflare Pages Function: POST /api/scan
 * מגדירים ב-Cloudflare (Settings → Variables and Secrets): ANTHROPIC_API_KEY, ואופציונלית SCAN_CODE.
 */
import { scanRecipe, type ScanEnv } from '../../server/scanRecipe';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const onRequestPost: PagesFunction<ScanEnv> = async ({ request, env }) => {
  // אותו מקור בלבד – כדי שאתרים אחרים לא ישתמשו במפתח
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  // הקוד יכול להיות בעברית – הדפדפן שולח אותו מקודד (כותרות HTTP הן ASCII בלבד)
  let code = request.headers.get('x-family-code');
  try {
    code = code === null ? null : decodeURIComponent(code);
  } catch {
    /* קוד לא תקין – ייכשל בהשוואה */
  }
  const result = await scanRecipe(body, code, env);
  return result.ok ? json({ recipe: result.recipe }) : json({ error: result.error }, result.status);
};

/** בדיקה קלה מהאפליקציה: האם הסריקה הופעלה ואם צריך קוד משפחתי */
export const onRequestGet: PagesFunction<ScanEnv> = async ({ env }) =>
  json({ enabled: !!env.ANTHROPIC_API_KEY, needsCode: !!env.SCAN_CODE });

/// <reference types="@cloudflare/workers-types" />
/**
 * Cloudflare Pages Function: GET /api/search
 * בלי q מחזיר האם החיפוש ברשת הופעל. עם q מחזיר תוצאות. איך מפעילים: ראו server/searchRecipes.ts
 */
import { fromOurApp, json } from '../../server/http';
import { searchEnabled, searchRecipes, type SearchEnv } from '../../server/searchRecipes';

export const onRequestGet: PagesFunction<SearchEnv> = async ({ request, env }) => {
  if (!fromOurApp(request)) return json({ error: 'failed' }, 403);
  const query = new URL(request.url).searchParams.get('q');
  if (query === null) return json({ enabled: searchEnabled(env) });
  const { status, body } = await searchRecipes(query, env);
  // אותו חיפוש שוב ביום הקרוב נענה מהזיכרון של הטלפון, בלי לבזבז מכסה
  return json(body, status, status === 200 ? 'private, max-age=86400' : 'no-store');
};

/// <reference types="@cloudflare/workers-types" />
/** Cloudflare Pages Function: GET /api/search. בלי q מחזיר האם החיפוש ברשת הופעל; עם q מחזיר תוצאות */
export const onRequestGet: PagesFunction = async () => new Response(JSON.stringify({ enabled: false }), { headers: { 'content-type': 'application/json; charset=utf-8' } });

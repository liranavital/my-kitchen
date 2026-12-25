/// <reference types="@cloudflare/workers-types" />
/** Cloudflare Pages Function: GET /api/import?url=... מביא מתכון מאתר (ראו server/importRecipe.ts) */
export const onRequestGet: PagesFunction = async () => new Response(JSON.stringify({ error: 'failed' }), { status: 501, headers: { 'content-type': 'application/json; charset=utf-8' } });

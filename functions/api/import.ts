/// <reference types="@cloudflare/workers-types" />
/** Cloudflare Pages Function: GET /api/import?url=... מביא מתכון מאתר. הלוגיקה והבדיקות ב-server/importRecipe.ts */
import { fromOurApp, json } from '../../server/http';
import { importRecipe } from '../../server/importRecipe';
import { claudeForPages, type PageEnv } from '../../server/pageWithClaude';

export const onRequestGet: PagesFunction<PageEnv> = async ({ request, env }) => {
  if (!fromOurApp(request)) return json({ error: 'failed' }, 403);
  const { host, searchParams } = new URL(request.url);
  const { status, body } = await importRecipe(searchParams.get('url'), { selfHost: host, askPage: claudeForPages(env ?? {}) });
  return json(body, status);
};

/**
 * מריץ את הפונקציות של Cloudflare (functions/api) גם בשרת המקומי של Vite,
 * כך ש-npm run dev ו-npm run preview מתנהגים כמו האתר האמיתי, בלי wrangler.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import { Buffer } from 'node:buffer';

type Handler = (ctx: { request: Request; env: Record<string, string | undefined> }) => Promise<Response> | Response;
type ApiModule = { onRequestGet?: Handler; onRequestPost?: Handler };

const ROUTES: Record<string, () => Promise<unknown>> = {
  '/api/scan': () => import('../functions/api/scan'),
  '/api/import': () => import('../functions/api/import'),
  '/api/search': () => import('../functions/api/search'),
};

async function handle(req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const load = ROUTES[url.pathname];
  if (!load) return next();
  try {
    const mod = (await load()) as ApiModule;
    const handler = req.method === 'POST' ? mod.onRequestPost : req.method === 'GET' ? mod.onRequestGet : undefined;
    if (!handler) {
      res.statusCode = 405;
      return void res.end();
    }
    const chunks: Buffer[] = [];
    if (req.method === 'POST') for await (const c of req) chunks.push(c as Buffer);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const request = new Request(url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
    const response = await handler({ request, env: process.env });
    res.statusCode = response.status;
    response.headers.forEach((v, k) => res.setHeader(k, v));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(`[api] ${url.pathname}`, err);
    res.statusCode = 500;
    res.end();
  }
}

export function devApi(): Plugin {
  return {
    name: 'my-kitchen-api',
    configureServer: (server) => void server.middlewares.use((req, res, next) => void handle(req, res, next)),
    configurePreviewServer: (server) => void server.middlewares.use((req, res, next) => void handle(req, res, next)),
  };
}

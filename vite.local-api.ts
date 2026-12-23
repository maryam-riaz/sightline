/**
 * Dev only: run this branch's own /api functions inside the Vite dev server, with the Gemini key from
 * .env.local. The key stays in this Node process; it is never sent to the browser or put in a build.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

const ROUTES = ['/api/describe', '/api/inspect', '/api/health'];
const MAX_BODY = 5_000_000;

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) return undefined;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined; // the handler answers 400
  }
}

export function localApi(env: Record<string, string>): Plugin {
  return {
    name: 'sightline-local-api',
    apply: 'serve',
    configureServer(server) {
      for (const name of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'MOCK_AI'])
        if (env[name]) process.env[name] = env[name];
      server.config.logger.info('  API: this branch, running on this laptop with your Gemini key');

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const path = req.url?.split('?')[0] ?? '';
        if (!ROUTES.includes(path)) return next();
        try {
          const body = req.method === 'POST' ? await readJson(req) : undefined;
          const { default: handler } = await server.ssrLoadModule(`${path}.ts`);
          // The parts of Vercel's request and response that our handlers use.
          const reply = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return reply;
            },
            json(data: unknown) {
              res.setHeader('content-type', 'application/json');
              res.end(JSON.stringify(data));
              return reply;
            },
          });
          await handler(Object.assign(req, { body }), reply);
        } catch (err) {
          server.config.logger.error(`  API error in ${path}: ${(err as Error).name}`);
          if (!res.headersSent) res.statusCode = 500;
          res.end();
        }
      });
    },
  };
}

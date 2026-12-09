import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleSessionChat } from './server/sessionChatHandler.ts';

const MAX_BODY_BYTES = 16 * 1024;

class HttpBodyError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function readBody(req: IncomingMessage): Promise<unknown> {
  const declaredLen = Number(req.headers['content-length']);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_BODY_BYTES) {
    return Promise.reject(new HttpBodyError(413, 'Payload too large'));
  }

  const contentType = req.headers['content-type'];
  if (typeof contentType === 'string' && !contentType.toLowerCase().includes('application/json')) {
    return Promise.reject(new HttpBodyError(415, 'Content-Type must be application/json'));
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpBodyError(413, 'Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        reject(new HttpBodyError(400, 'Empty JSON body'));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpBodyError(400, 'Malformed JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function attachApiMiddleware(
  middlewares: {
    use: (
      path: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void,
    ) => void;
  },
): void {
  middlewares.use('/api/session-chat', (req, res, next) => {
    if (!req.url || req.url.split('?')[0] !== '/') {
      next();
      return;
    }

    void (async () => {
      let body: unknown = undefined;
      if (req.method === 'POST') {
        try {
          body = await readBody(req);
        } catch (err) {
          const status = err instanceof HttpBodyError ? err.status : 400;
          const message = err instanceof HttpBodyError ? err.message : 'Invalid request body';
          res.writeHead(status, {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
          });
          res.end(JSON.stringify({ error: message }));
          return;
        }
      }

      const clientIp =
        (process.env.TRUST_PROXY === 'true' && typeof req.headers['x-forwarded-for'] === 'string'
          ? req.headers['x-forwarded-for'].split(',')[0]
          : req.socket.remoteAddress) || '127.0.0.1';
      const sessionHeader =
        typeof req.headers['x-nori-session'] === 'string'
          ? req.headers['x-nori-session']
          : undefined;

      const result = await handleSessionChat({
        method: req.method || 'GET',
        body,
        clientIp: clientIp.trim(),
        sessionHeader,
      });

      res.writeHead(result.status, result.headers);
      res.end(JSON.stringify(result.body));
    })();
  });
}

function noriApiPlugin(): Plugin {
  return {
    name: 'nori-api-middleware',
    configureServer(server) {
      attachApiMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load server-only env vars (.env / .env.local) into Node's process.env for /api/session-chat
  // without exposing non-VITE_ secrets to the client bundle.
  const serverEnv = loadEnv(mode, process.cwd(), '');
  if (!process.env.GEMINI_API_KEY && serverEnv.GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY = serverEnv.GEMINI_API_KEY;
  }
  if (!process.env.GROQ_API_KEY && serverEnv.GROQ_API_KEY) {
    process.env.GROQ_API_KEY = serverEnv.GROQ_API_KEY;
  }
  if (!process.env.TRUST_PROXY && serverEnv.TRUST_PROXY) {
    process.env.TRUST_PROXY = serverEnv.TRUST_PROXY;
  }

  return {
    plugins: [react(), tailwindcss(), noriApiPlugin()],
    server: {
      port: 5173,
    },
  };
});

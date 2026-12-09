import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleSessionChat } from './sessionChatHandler.js';

try {
  // Load .env in standalone Node mode when present (Node 20.12+)
  process.loadEnvFile?.();
} catch {
  // .env is optional
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const port = Number(process.env.PORT || 3000);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const MAX_BODY_BYTES = 16 * 1024;

class HttpBodyError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function resolveClientIp(req: http.IncomingMessage): string {
  if (process.env.TRUST_PROXY === 'true' && typeof req.headers['x-forwarded-for'] === 'string') {
    const first = req.headers['x-forwarded-for'].split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket.remoteAddress || 'unknown';
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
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

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/session-chat') {
    let body: unknown = undefined;
    if (req.method === 'POST') {
      try {
        body = await readJsonBody(req);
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

    const clientIp = resolveClientIp(req);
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
    return;
  }

  // Static serving for production build with strict root containment
  const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const candidate = path.resolve(distDir, relPath);
  if (candidate !== distDir && !candidate.startsWith(distDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(candidate);
    const filePath = stat.isDirectory() ? path.join(candidate, 'index.html') : candidate;
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  } catch {
    try {
      const indexHtml = await fs.readFile(path.join(distDir, 'index.html'));
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(indexHtml);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found. Run npm run build first.');
    }
  }
});

server.listen(port, () => {
  console.log(`Nori server listening on http://localhost:${port}`);
});

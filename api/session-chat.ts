import { handleSessionChat } from '../server/sessionChatHandler.ts';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  setHeader: (name: string, value: string) => void;
  json: (data: unknown) => void;
}

const MAX_BODY_BYTES = 16 * 1024;

function firstHeaderValue(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') return undefined;
  const first = raw.split(',')[0]?.trim();
  return first || undefined;
}

function resolveVercelClientIp(req: VercelRequestLike): string {
  // Prefer platform-set edge IP headers before falling back to x-forwarded-for / socket
  return (
    firstHeaderValue(req.headers?.['x-vercel-forwarded-for']) ??
    firstHeaderValue(req.headers?.['x-real-ip']) ??
    firstHeaderValue(req.headers?.['x-forwarded-for']) ??
    req.socket?.remoteAddress?.trim() ??
    'unknown'
  );
}

function setSecurityHeaders(res: VercelResponseLike): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike,
): Promise<void> {
  const method = req.method ?? 'GET';
  const clientIp = resolveVercelClientIp(req);
  const sessionHeader =
    typeof req.headers?.['x-nori-session'] === 'string'
      ? req.headers['x-nori-session']
      : undefined;

  if (method === 'POST') {
    const contentType = firstHeaderValue(req.headers?.['content-type']);
    if (contentType && !contentType.toLowerCase().includes('application/json')) {
      setSecurityHeaders(res);
      res.status(415).json({ error: 'Content-Type must be application/json' });
      return;
    }
  }

  let body = req.body;
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
      setSecurityHeaders(res);
      res.status(413).json({ error: 'Payload too large' });
      return;
    }
    try {
      body = JSON.parse(body);
    } catch {
      setSecurityHeaders(res);
      res.status(400).json({ error: 'Malformed JSON payload' });
      return;
    }
  } else if (body !== undefined && body !== null) {
    try {
      if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES) {
        setSecurityHeaders(res);
        res.status(413).json({ error: 'Payload too large' });
        return;
      }
    } catch {
      setSecurityHeaders(res);
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }
  }

  const result = await handleSessionChat({
    method,
    body,
    clientIp,
    sessionHeader,
  });

  for (const [k, v] of Object.entries(result.headers)) {
    res.setHeader(k, v);
  }
  res.status(result.status).json(result.body);
}

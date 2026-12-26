import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Security headers on every response, and a log line that carries no query string or body. */
export function requestContext(log: (line: string) => void) {
  return (req: Request & { requestId?: string }, res: Response, next: NextFunction) => {
    const started = Date.now();
    req.requestId = randomUUID();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Request-Id', req.requestId);
    res.on('finish', () => {
      const route = (req.route as { path?: string } | undefined)?.path ?? '(unmatched)';
      log(`${req.requestId} ${req.method} ${route} ${res.statusCode} ${Date.now() - started}ms`);
    });
    next();
  };
}

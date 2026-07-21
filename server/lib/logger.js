import { randomUUID } from 'node:crypto';

const SENSITIVE_HEADER = /authorization|cookie|x-user-id|api-key|token/i;

function scrubHeaders(headers) {
  const clone = {};
  for (const [key, value] of Object.entries(headers)) {
    clone[key] = SENSITIVE_HEADER.test(key) ? '[redacted]' : value;
  }
  return clone;
}

export function makeLogger({ sink = console.log } = {}) {
  return function requestLogger(req, res, next) {
    req.requestId = randomUUID();
    const startedAt = Date.now();
    res.on('finish', () => {
      sink(
        JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : 'info',
          requestId: req.requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - startedAt,
          userId: req.userId || null,
          headers: scrubHeaders(req.headers)
        })
      );
    });
    next();
  };
}

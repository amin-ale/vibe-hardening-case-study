export function makeRateLimiter({ windowMs = 60_000, max = 20, keyFn } = {}) {
  const hits = new Map();
  const resolveKey = keyFn || ((req) => req.userId || req.ip || 'anonymous');

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = resolveKey(req);
    const entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'rate limit exceeded' });
    }

    entry.count += 1;
    return next();
  };
}

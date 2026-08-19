import { verifyJwt } from './jwt.js';

export function makeAuthMiddleware({ jwtSecret, audience }) {
  return function requireUser(req, res, next) {
    const header = req.header('authorization') || '';
    const match = header.match(/^Bearer (.+)$/i);
    if (!match) {
      return res.status(401).json({ error: 'authentication required' });
    }
    try {
      const claims = verifyJwt(match[1], jwtSecret, { audience });
      if (!claims.sub) throw new Error('missing subject');
      req.userId = claims.sub;
      req.authClaims = claims;
      return next();
    } catch {
      return res.status(401).json({ error: 'invalid token' });
    }
  };
}

import { signJwt } from '../../server/lib/jwt.js';

export const JWT_SECRET = 'test-jwt-secret-value';

export function tokenFor(userId, options) {
  return signJwt({ sub: userId }, JWT_SECRET, options);
}

export function bearer(userId, options) {
  return `Bearer ${tokenFor(userId, options)}`;
}

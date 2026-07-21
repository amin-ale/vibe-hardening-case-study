import { createHmac, timingSafeEqual } from 'node:crypto';

function encodeSegment(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signature(headerAndBody, secret) {
  return createHmac('sha256', secret).update(headerAndBody).digest('base64url');
}

export function signJwt(payload, secret, { expiresInSeconds = 3600 } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeSegment({ alg: 'HS256', typ: 'JWT' });
  const body = encodeSegment({ iat: now, exp: now + expiresInSeconds, ...payload });
  return `${header}.${body}.${signature(`${header}.${body}`, secret)}`;
}

export function verifyJwt(token, secret) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new Error('malformed token');
  const [header, body, provided] = parts;
  const expected = signature(`${header}.${body}`, secret);
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) {
    throw new Error('invalid signature');
  }
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (typeof claims.exp === 'number' && claims.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('token expired');
  }
  return claims;
}

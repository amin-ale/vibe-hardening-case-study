import { createHmac, timingSafeEqual } from 'node:crypto';

const ALGORITHM = 'HS256';
const DEFAULT_AUDIENCE = 'authenticated';
// Supabase signs the anon and service-role API keys with this same secret. They are structurally
// valid JWTs, so the only thing separating them from a user token is their claims.
const NON_USER_ROLES = new Set(['anon', 'service_role']);

function encodeSegment(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decodeSegment(segment) {
  const decoded = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  if (decoded === null || typeof decoded !== 'object' || Array.isArray(decoded)) {
    throw new Error('malformed token');
  }
  return decoded;
}

function signature(headerAndBody, secret) {
  return createHmac('sha256', secret).update(headerAndBody).digest('base64url');
}

export function signJwt(payload, secret, { expiresInSeconds = 3600 } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeSegment({ alg: ALGORITHM, typ: 'JWT' });
  const body = encodeSegment({
    aud: DEFAULT_AUDIENCE,
    role: DEFAULT_AUDIENCE,
    iat: now,
    exp: now + expiresInSeconds,
    ...payload
  });
  return `${header}.${body}.${signature(`${header}.${body}`, secret)}`;
}

export function verifyJwt(token, secret, { audience = DEFAULT_AUDIENCE } = {}) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new Error('malformed token');
  const [header, body, provided] = parts;

  // Verify the signature before parsing anything, and recompute it as HS256 rather than trusting
  // the header's `alg` -- that is what makes `alg: none` a signature failure rather than a bypass.
  const expected = signature(`${header}.${body}`, secret);
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) {
    throw new Error('invalid signature');
  }

  // Reject a mislabelled algorithm outright. The signature check above already refuses it, but a
  // token claiming RS256 is not a token this verifier should be interpreting as HS256.
  if (decodeSegment(header).alg !== ALGORITHM) throw new Error('unsupported algorithm');

  const claims = decodeSegment(body);
  const now = Math.floor(Date.now() / 1000);

  // Required, and required to be a NUMBER. Left optional, a token minted without one never
  // expires; typed loosely, `exp: "1787000000"` skips the comparison entirely.
  if (!Number.isFinite(claims.exp)) throw new Error('missing expiry');
  if (claims.exp < now) throw new Error('token expired');

  if (claims.nbf !== undefined) {
    if (!Number.isFinite(claims.nbf)) throw new Error('malformed not-before');
    if (claims.nbf > now) throw new Error('token not yet valid');
  }

  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(audience)) throw new Error('wrong audience');

  if (claims.role !== undefined && NON_USER_ROLES.has(claims.role)) {
    throw new Error('not a user token');
  }

  return claims;
}

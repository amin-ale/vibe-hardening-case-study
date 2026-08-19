import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { signJwt, verifyJwt } from '../../server/lib/jwt.js';
import { JWT_SECRET } from '../helpers/auth.js';

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);

// Mint a token with an arbitrary header and claims, correctly signed with the real secret. This is
// the interesting attacker: someone who has a valid signature but the wrong claims.
function mint(claims, header = { alg: 'HS256', typ: 'JWT' }) {
  const h = b64(header);
  const p = b64(claims);
  return `${h}.${p}.${createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest('base64url')}`;
}

describe('jwt verification', () => {
  it('accepts a well formed token and returns its claims', () => {
    const claims = verifyJwt(signJwt({ sub: 'user-1' }, JWT_SECRET), JWT_SECRET);
    expect(claims.sub).toBe('user-1');
    expect(claims.aud).toBe('authenticated');
  });

  it('rejects a token signed with a different secret', () => {
    expect(() => verifyJwt(signJwt({ sub: 'user-1' }, 'other-secret'), JWT_SECRET)).toThrow(/signature/);
  });

  it('rejects an alg:none forgery', () => {
    expect(() => verifyJwt(`${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'user-1' })}.`, JWT_SECRET)).toThrow();
  });

  it('rejects a correctly signed token that relabels the algorithm', () => {
    const token = mint({ sub: 'user-1', aud: 'authenticated', exp: now() + 600 }, { alg: 'RS256', typ: 'JWT' });
    expect(() => verifyJwt(token, JWT_SECRET)).toThrow(/algorithm/);
  });

  it('rejects a token with no expiry rather than treating it as eternal', () => {
    expect(() => verifyJwt(mint({ sub: 'user-1', aud: 'authenticated' }), JWT_SECRET)).toThrow(/expiry/);
  });

  it('rejects an expiry that is not a number', () => {
    // A string exp silently skipped the comparison, so a long-expired token verified.
    const token = mint({ sub: 'user-1', aud: 'authenticated', exp: String(now() - 99_999) });
    expect(() => verifyJwt(token, JWT_SECRET)).toThrow(/expiry/);
  });

  it('rejects an expired token', () => {
    expect(() => verifyJwt(signJwt({ sub: 'user-1' }, JWT_SECRET, { expiresInSeconds: -10 }), JWT_SECRET)).toThrow(/expired/);
  });

  it('rejects a token that is not yet valid', () => {
    const token = mint({ sub: 'user-1', aud: 'authenticated', exp: now() + 600, nbf: now() + 300 });
    expect(() => verifyJwt(token, JWT_SECRET)).toThrow(/not yet valid/);
  });

  it('rejects a token issued for a different audience', () => {
    const token = mint({ sub: 'user-1', aud: 'some-other-app', exp: now() + 600 });
    expect(() => verifyJwt(token, JWT_SECRET)).toThrow(/audience/);
  });

  it('accepts the spec-legal array form of aud', () => {
    const token = mint({ sub: 'user-1', aud: ['authenticated', 'other'], exp: now() + 600 });
    expect(verifyJwt(token, JWT_SECRET).sub).toBe('user-1');
  });

  it('rejects the anon and service-role API keys, which share this secret', () => {
    // Supabase signs both with the project JWT secret, so they verify. Only the claims say no.
    for (const role of ['anon', 'service_role']) {
      const token = mint({ sub: 'user-1', aud: 'authenticated', role, exp: now() + 600 });
      expect(() => verifyJwt(token, JWT_SECRET)).toThrow(/not a user token/);
    }
  });

  it('rejects a body that is not an object', () => {
    expect(() => verifyJwt(mint('just-a-string'), JWT_SECRET)).toThrow(/malformed/);
  });
});

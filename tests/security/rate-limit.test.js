import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { makeApp } from '../helpers/makeApp.js';
import { bearer } from '../helpers/auth.js';
import { ATTACKER_ID, ATTACKER_EXPENSE_ID } from '../helpers/seed.js';

describe('rate limiting on the AI endpoint', () => {
  it('returns 429 once the window budget is spent', async () => {
    const { app } = makeApp({ rateLimit: { windowMs: 60_000, max: 3 } });
    const auth = bearer(ATTACKER_ID);
    const statuses = [];
    for (let i = 0; i < 6; i += 1) {
      const res = await request(app)
        .post(`/api/expenses/${ATTACKER_EXPENSE_ID}/categorize`)
        .set('Authorization', auth)
        .send({ vendor: 'Uber', description: 'ride' });
      statuses.push(res.status);
    }
    expect(statuses.filter((s) => s === 200)).toHaveLength(3);
    expect(statuses.filter((s) => s === 429)).toHaveLength(3);
  });

  it('sets a Retry-After header when throttling', async () => {
    const { app } = makeApp({ rateLimit: { windowMs: 60_000, max: 1 } });
    const auth = bearer(ATTACKER_ID);
    await request(app)
      .post(`/api/expenses/${ATTACKER_EXPENSE_ID}/categorize`)
      .set('Authorization', auth)
      .send({ vendor: 'Uber', description: 'ride' });
    const throttled = await request(app)
      .post(`/api/expenses/${ATTACKER_EXPENSE_ID}/categorize`)
      .set('Authorization', auth)
      .send({ vendor: 'Uber', description: 'ride' });
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers['retry-after'])).toBeGreaterThan(0);
  });
});

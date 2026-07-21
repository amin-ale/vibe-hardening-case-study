import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { makeApp } from '../helpers/makeApp.js';
import { bearer } from '../helpers/auth.js';
import { ATTACKER_ID, ATTACKER_EXPENSE_ID } from '../helpers/seed.js';

const auth = bearer(ATTACKER_ID);

describe('input validation', () => {
  it('rejects an expense with no vendor', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', auth)
      .send({ amount_cents: 1000 });
    expect(res.status).toBe(400);
  });

  it('rejects a negative amount', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', auth)
      .send({ vendor: 'refund abuse', amount_cents: -5000 });
    expect(res.status).toBe(400);
  });

  it('rejects a non-numeric amount', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', auth)
      .send({ vendor: 'typed wrong', amount_cents: 'lots' });
    expect(res.status).toBe(400);
  });

  it('rejects a malformed currency', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', auth)
      .send({ vendor: 'ok', amount_cents: 1000, currency: 'DOLLARS' });
    expect(res.status).toBe(400);
  });

  it('rejects an empty update', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .patch(`/api/expenses/${ATTACKER_EXPENSE_ID}`)
      .set('Authorization', auth)
      .send({});
    expect(res.status).toBe(400);
  });

  it('accepts a well formed expense', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', auth)
      .send({ vendor: 'Notion', amount_cents: 1200, currency: 'USD', description: 'workspace' });
    expect(res.status).toBe(201);
    expect(res.body.vendor).toBe('Notion');
    expect(res.body.amount_cents).toBe(1200);
  });
});

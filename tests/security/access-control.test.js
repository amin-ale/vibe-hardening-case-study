import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { makeApp } from '../helpers/makeApp.js';
import { bearer } from '../helpers/auth.js';
import {
  ATTACKER_ID,
  ATTACKER_EXPENSE_ID,
  VICTIM_ID,
  VICTIM_EXPENSE_ID,
  VICTIM_RECEIPT_ID
} from '../helpers/seed.js';

describe('authentication', () => {
  it('rejects requests with no token', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/expenses');
    expect(res.status).toBe(401);
  });

  it('rejects a forged token', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .get('/api/expenses')
      .set('Authorization', 'Bearer not.a.real.jwt');
    expect(res.status).toBe(401);
  });

  it('leaves the health check open', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});

describe('object level authorization', () => {
  it('scopes the expense list to the authenticated user', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/expenses').set('Authorization', bearer(ATTACKER_ID));
    expect(res.status).toBe(200);
    expect(res.body.every((row) => row.user_id === ATTACKER_ID)).toBe(true);
    expect(res.body.map((row) => row.id)).not.toContain(VICTIM_EXPENSE_ID);
  });

  it('returns 404 when reading another users expense (BOLA closed)', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .get(`/api/expenses/${VICTIM_EXPENSE_ID}`)
      .set('Authorization', bearer(ATTACKER_ID));
    expect(res.status).toBe(404);
  });

  it('lets the owner read their own expense', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .get(`/api/expenses/${VICTIM_EXPENSE_ID}`)
      .set('Authorization', bearer(VICTIM_ID));
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(VICTIM_EXPENSE_ID);
  });

  it('refuses to update another users expense and leaves it untouched', async () => {
    const { app } = makeApp();
    const attempt = await request(app)
      .patch(`/api/expenses/${VICTIM_EXPENSE_ID}`)
      .set('Authorization', bearer(ATTACKER_ID))
      .send({ vendor: 'pwned' });
    expect(attempt.status).toBe(404);

    const check = await request(app)
      .get(`/api/expenses/${VICTIM_EXPENSE_ID}`)
      .set('Authorization', bearer(VICTIM_ID));
    expect(check.body.vendor).toBe('Marriott Hotels');
  });

  it('refuses to delete another users expense', async () => {
    const { app } = makeApp();
    const attempt = await request(app)
      .delete(`/api/expenses/${VICTIM_EXPENSE_ID}`)
      .set('Authorization', bearer(ATTACKER_ID));
    expect(attempt.status).toBe(404);

    const check = await request(app)
      .get(`/api/expenses/${VICTIM_EXPENSE_ID}`)
      .set('Authorization', bearer(VICTIM_ID));
    expect(check.status).toBe(200);
  });

  it('ignores attacker-supplied user_id and status on create', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', bearer(ATTACKER_ID))
      .send({ vendor: 'planted', amount_cents: 1000, user_id: VICTIM_ID, status: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user_id).toBe(ATTACKER_ID);
    expect(res.body.status).toBe('active');
  });

  it('returns 404 when signing another users receipt (IDOR closed)', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .get(`/api/receipts/${VICTIM_RECEIPT_ID}/signed-url`)
      .set('Authorization', bearer(ATTACKER_ID));
    expect(res.status).toBe(404);
  });

  it('lets the owner sign their own receipt', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .get(`/api/receipts/${VICTIM_RECEIPT_ID}/signed-url`)
      .set('Authorization', bearer(VICTIM_ID));
    expect(res.status).toBe(200);
    expect(res.body.url).toMatch(/^https:\/\/storage\.test\/receipts\//);
  });

  it('categorizes the stored expense and ignores attacker-supplied body fields', async () => {
    const { app } = makeApp();
    const res = await request(app)
      .post(`/api/expenses/${ATTACKER_EXPENSE_ID}/categorize`)
      .set('Authorization', bearer(ATTACKER_ID))
      .send({ vendor: 'Uber', description: 'airport flight' });
    expect(res.status).toBe(200);
    expect(res.body.category).toBe('Meals');
    expect(res.body.expense.category).toBe('Meals');
  });
});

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

// supabase-js returns failures as values. A handler that destructures only `data` proceeds on
// undefined: the write is lost but answered 201, and the read answers "you have nothing".
// Every route must instead surface the failure and deny.
const auth = bearer(ATTACKER_ID);

describe('database failures are surfaced, not swallowed', () => {
  it('does not report an empty list when the select fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'expenses', op: 'select' });
    const res = await request(app).get('/api/expenses').set('Authorization', auth);
    expect(res.status).toBe(500);
    expect(res.body).not.toEqual([]);
  });

  it('does not report 404 when the ownership lookup fails', async () => {
    // A failed gate must not be indistinguishable from "you do not own this".
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'expenses', op: 'select' });
    const res = await request(app).get(`/api/expenses/${ATTACKER_EXPENSE_ID}`).set('Authorization', auth);
    expect(res.status).toBe(500);
  });

  it('does not report 201 when the insert fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'expenses', op: 'insert' });
    const res = await request(app)
      .post('/api/expenses')
      .set('Authorization', auth)
      .send({ vendor: 'Notion', amount_cents: 1200, currency: 'USD' });
    expect(res.status).toBe(500);
    expect(res.body.id).toBeUndefined();
  });

  it('does not report success when the update fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'expenses', op: 'update' });
    const res = await request(app)
      .patch(`/api/expenses/${ATTACKER_EXPENSE_ID}`)
      .set('Authorization', auth)
      .send({ vendor: 'renamed' });
    expect(res.status).toBe(500);
  });

  it('does not report ok when the delete fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'expenses', op: 'delete' });
    const res = await request(app).delete(`/api/expenses/${ATTACKER_EXPENSE_ID}`).set('Authorization', auth);
    expect(res.status).toBe(500);
    expect(res.body.ok).toBeUndefined();
  });

  it('does not report 201 when the receipt insert fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'receipts', op: 'insert' });
    const res = await request(app)
      .post('/api/receipts')
      .set('Authorization', auth)
      .send({ expense_id: ATTACKER_EXPENSE_ID, storage_path: `${ATTACKER_ID}/invoice.pdf` });
    expect(res.status).toBe(500);
    expect(res.body.id).toBeUndefined();
  });

  it('does not hand back an undefined url when signing fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failStorage();
    const res = await request(app)
      .get(`/api/receipts/${VICTIM_RECEIPT_ID}/signed-url`)
      .set('Authorization', bearer(VICTIM_ID));
    expect(res.status).toBe(500);
    expect(res.body).not.toHaveProperty('url');
  });

  it('does not report a category as applied when the write fails', async () => {
    const { app, supabase } = makeApp();
    supabase.failOn({ table: 'expenses', op: 'update' });
    const res = await request(app)
      .post(`/api/expenses/${ATTACKER_EXPENSE_ID}/categorize`)
      .set('Authorization', auth)
      .send({});
    expect(res.status).toBe(500);
    expect(res.body.category).toBeUndefined();
  });

  it('logs the failure with a request id and leaks no database internals to the caller', async () => {
    const { app, supabase, logs } = makeApp();
    supabase.failOn(
      { table: 'expenses', op: 'select' },
      { code: '23505', message: 'duplicate key value violates unique constraint', details: 'Key (email)=(jane@corp.com) already exists' }
    );
    const res = await request(app).get('/api/expenses').set('Authorization', auth);

    expect(res.body).toEqual({ error: 'internal error' });

    const errorLine = logs.map((line) => JSON.parse(line)).find((entry) => entry.level === 'error');
    expect(errorLine.requestId).toBeTruthy();
    expect(errorLine.message).toContain('expenses.select');
    expect(errorLine.message).toContain('23505');
    // The Postgres `details` field carries offending column VALUES; it must not reach the log (V-18).
    expect(logs.join('\n')).not.toContain('jane@corp.com');
  });
});

describe('a real not-found is still a 404, not a database failure', () => {
  it('returns 404 for another users expense even though single() errors on no rows', async () => {
    const { app } = makeApp();
    const res = await request(app).get(`/api/expenses/${VICTIM_EXPENSE_ID}`).set('Authorization', auth);
    expect(res.status).toBe(404);
  });

  it('returns 404 for another users receipt', async () => {
    const { app } = makeApp();
    const res = await request(app).get(`/api/receipts/${VICTIM_RECEIPT_ID}/signed-url`).set('Authorization', auth);
    expect(res.status).toBe(404);
  });
});

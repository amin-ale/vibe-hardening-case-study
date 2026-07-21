import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { makeApp } from '../helpers/makeApp.js';
import { tokenFor } from '../helpers/auth.js';
import { ATTACKER_ID } from '../helpers/seed.js';

describe('structured logging', () => {
  it('emits one structured line per request without leaking the token', async () => {
    const { app, logs } = makeApp();
    const token = tokenFor(ATTACKER_ID);
    await request(app).get('/api/expenses').set('Authorization', `Bearer ${token}`);

    const requestLines = logs.map((line) => JSON.parse(line)).filter((entry) => entry.path === '/api/expenses');
    expect(requestLines).toHaveLength(1);
    const entry = requestLines[0];
    expect(entry.status).toBe(200);
    expect(entry.userId).toBe(ATTACKER_ID);
    expect(entry.headers.authorization).toBe('[redacted]');
    expect(logs.join('\n')).not.toContain(token);
  });
});

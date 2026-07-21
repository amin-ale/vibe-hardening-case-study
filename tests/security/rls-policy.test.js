import { describe, it, expect } from 'vitest';
import { parseMigrations, canAccess } from '../../server/lib/rlsPolicy.js';
import { readMigrations } from '../helpers/migrations.js';
import { ATTACKER_ID, VICTIM_ID } from '../helpers/seed.js';

const parsed = parseMigrations(readMigrations());
const victimExpense = { id: 'e1', user_id: VICTIM_ID };
const victimProfile = { id: VICTIM_ID };

describe('row level security policies (evaluated from the SQL)', () => {
  it('enables RLS on every application table', () => {
    for (const table of ['profiles', 'expenses', 'receipts', 'categories']) {
      expect(parsed.rlsEnabled.has(table)).toBe(true);
    }
  });

  it('lets the owner read their own expense', () => {
    expect(canAccess({ policies: parsed.policies, table: 'expenses', command: 'select', authUid: VICTIM_ID, row: victimExpense })).toBe(true);
  });

  it('blocks a different user from reading an expense', () => {
    expect(canAccess({ policies: parsed.policies, table: 'expenses', command: 'select', authUid: ATTACKER_ID, row: victimExpense })).toBe(false);
  });

  it('blocks inserting an expense on behalf of another user', () => {
    const forged = { id: 'e2', user_id: VICTIM_ID };
    expect(canAccess({ policies: parsed.policies, table: 'expenses', command: 'insert', authUid: ATTACKER_ID, row: forged })).toBe(false);
  });

  it('drops the permissive profiles policy from the initial migration', () => {
    const permissive = parsed.policies.filter((policy) => policy.table === 'profiles' && policy.using === 'true');
    expect(permissive).toHaveLength(0);
  });

  it('restricts profiles to the owning user', () => {
    expect(canAccess({ policies: parsed.policies, table: 'profiles', command: 'select', authUid: VICTIM_ID, row: victimProfile })).toBe(true);
    expect(canAccess({ policies: parsed.policies, table: 'profiles', command: 'select', authUid: ATTACKER_ID, row: victimProfile })).toBe(false);
  });

  it('denies access to a table with no policies', () => {
    expect(canAccess({ policies: parsed.policies, table: 'unknown', command: 'select', authUid: VICTIM_ID, row: {} })).toBe(false);
  });
});

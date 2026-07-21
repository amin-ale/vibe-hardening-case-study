import { describe, it, expect } from 'vitest';
import { parseMigrations, lintPolicies } from '../../server/lib/rlsPolicy.js';
import { readMigrations } from '../helpers/migrations.js';

const parsed = parseMigrations(readMigrations());

describe('migration policy lint', () => {
  it('discovers every application table', () => {
    expect([...parsed.tables].sort()).toEqual(['categories', 'expenses', 'profiles', 'receipts']);
  });

  it('reports no tables missing RLS or policies', () => {
    expect(lintPolicies(parsed)).toEqual([]);
  });

  it('defines at least one policy per application table', () => {
    for (const table of parsed.tables) {
      const count = parsed.policies.filter((policy) => policy.table === table).length;
      expect(count).toBeGreaterThan(0);
    }
  });
});

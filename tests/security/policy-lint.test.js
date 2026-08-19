import { describe, it, expect } from 'vitest';
import { parseMigrations, lintPolicies } from '../../server/lib/rlsPolicy.js';
import { readMigrations, readMigration } from '../helpers/migrations.js';

const parsed = parseMigrations(readMigrations());
const vibeCoded = parseMigrations([readMigration('0001_init.sql')]);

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

  it('flags the permissive using (true) policy the vibe-coded migration shipped (V-12)', () => {
    const profiles = lintPolicies(vibeCoded).filter((problem) => problem.table === 'profiles');
    expect(profiles).toHaveLength(1);
    expect(profiles[0].issue).toMatch(/permissive/i);
  });

  it('still flags the tables that shipped with no RLS at all (V-09/V-10/V-11)', () => {
    const missingRls = lintPolicies(vibeCoded)
      .filter((problem) => problem.issue === 'row level security not enabled')
      .map((problem) => problem.table)
      .sort();
    expect(missingRls).toEqual(['categories', 'expenses', 'receipts']);
  });
});

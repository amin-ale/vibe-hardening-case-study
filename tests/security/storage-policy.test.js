import { describe, it, expect } from 'vitest';
import { readMigration } from '../helpers/migrations.js';

const initial = readMigration('0001_init.sql');
const storage = readMigration('0003_storage_policies.sql');

describe('storage bucket hardening', () => {
  it('shipped a public bucket in the initial migration', () => {
    expect(initial).toMatch(/values \('receipts', 'receipts', true\)/);
  });

  it('turns the receipts bucket private', () => {
    expect(storage).toMatch(/update storage\.buckets set public = false where id = 'receipts'/);
  });

  it('scopes object access to the owning users folder', () => {
    const ownerScoped = /auth\.uid\(\)::text = \(storage\.foldername\(name\)\)\[1\]/g;
    const matches = storage.match(ownerScoped) || [];
    expect(matches.length).toBeGreaterThanOrEqual(3);
  });

  it('covers read, insert and delete on storage objects', () => {
    expect(storage).toMatch(/for select using/i);
    expect(storage).toMatch(/for insert with check/i);
    expect(storage).toMatch(/for delete using/i);
  });
});

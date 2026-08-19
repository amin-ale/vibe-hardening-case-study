import { describe, it, expect } from 'vitest';
import { isOwnedStoragePath } from '../../server/lib/storagePath.js';
import { ATTACKER_ID, VICTIM_ID } from '../helpers/seed.js';

describe('storage object ownership', () => {
  it('accepts a key inside the callers own folder', () => {
    expect(isOwnedStoragePath(`${ATTACKER_ID}/invoice.pdf`, ATTACKER_ID)).toBe(true);
    expect(isOwnedStoragePath(`${ATTACKER_ID}/2026/06/invoice.pdf`, ATTACKER_ID)).toBe(true);
  });

  it('rejects another users folder', () => {
    expect(isOwnedStoragePath(`${VICTIM_ID}/marriott-invoice.pdf`, ATTACKER_ID)).toBe(false);
  });

  it('rejects a bare key with no owning folder', () => {
    expect(isOwnedStoragePath('marriott-invoice.pdf', ATTACKER_ID)).toBe(false);
    expect(isOwnedStoragePath(`${ATTACKER_ID}/`, ATTACKER_ID)).toBe(false);
  });

  it('rejects traversal and empty segments', () => {
    expect(isOwnedStoragePath(`${ATTACKER_ID}/../${VICTIM_ID}/invoice.pdf`, ATTACKER_ID)).toBe(false);
    expect(isOwnedStoragePath(`${ATTACKER_ID}//invoice.pdf`, ATTACKER_ID)).toBe(false);
    expect(isOwnedStoragePath(`/${ATTACKER_ID}/invoice.pdf`, ATTACKER_ID)).toBe(false);
  });

  it('rejects a prefix that merely starts with the callers id', () => {
    expect(isOwnedStoragePath(`${ATTACKER_ID}-evil/invoice.pdf`, ATTACKER_ID)).toBe(false);
  });

  it('rejects non-string and missing input', () => {
    expect(isOwnedStoragePath(null, ATTACKER_ID)).toBe(false);
    expect(isOwnedStoragePath(`${ATTACKER_ID}/invoice.pdf`, undefined)).toBe(false);
  });
});

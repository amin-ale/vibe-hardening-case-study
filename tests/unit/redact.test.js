import { describe, it, expect } from 'vitest';
import { redact } from '../../server/lib/redact.js';

describe('PII redaction', () => {
  it('masks email addresses', () => {
    const out = redact('receipt for jane.doe@corp.com please');
    expect(out).toContain('[email]');
    expect(out).not.toContain('jane.doe@corp.com');
  });

  it('masks card numbers', () => {
    const out = redact('paid with 4242 4242 4242 4242');
    expect(out).toContain('[card]');
    expect(out).not.toContain('4242 4242 4242 4242');
  });

  it('masks phone numbers', () => {
    const out = redact('call the vendor at 415-555-0132');
    expect(out).toContain('[phone]');
    expect(out).not.toContain('415-555-0132');
  });

  it('masks social security numbers', () => {
    const out = redact('contractor ssn 123-45-6789');
    expect(out).toContain('[ssn]');
    expect(out).not.toContain('123-45-6789');
  });

  it('masks a card written with dots', () => {
    expect(redact('paid with 4242.4242.4242.4242')).toBe('paid with [card]');
  });

  it('masks a social security number written with spaces', () => {
    expect(redact('contractor ssn 123 45 6789')).toBe('contractor ssn [ssn]');
  });

  it('does not swallow the character after a card number', () => {
    // The separator used to be allowed AFTER the final digit, so the run ate the following space.
    expect(redact('invoice 4242424242424242 for Marriott')).toBe('invoice [card] for Marriott');
  });

  it('masks the whole phone number including a leading country code', () => {
    expect(redact('call +1 (415) 555-0132 today')).toBe('call [phone] today');
  });

  it('masks a dot separated phone number without the ssn rule stealing it', () => {
    expect(redact('call 415.555.0132')).toBe('call [phone]');
  });

  it('leaves short digit runs and dates alone', () => {
    expect(redact('invoice 4242 for 3 pallets')).toBe('invoice 4242 for 3 pallets');
    expect(redact('order 2026-06-20 for 48200')).toBe('order 2026-06-20 for 48200');
  });

  it('leaves ordinary text untouched', () => {
    expect(redact('Blue Bottle Coffee, team standup')).toBe('Blue Bottle Coffee, team standup');
  });

  it('handles null input', () => {
    expect(redact(null)).toBe('');
  });
});

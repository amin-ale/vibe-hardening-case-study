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

  it('leaves ordinary text untouched', () => {
    expect(redact('Blue Bottle Coffee, team standup')).toBe('Blue Bottle Coffee, team standup');
  });

  it('handles null input', () => {
    expect(redact(null)).toBe('');
  });
});

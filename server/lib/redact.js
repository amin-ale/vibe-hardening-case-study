const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CARD = /\b(?:\d[ -]?){13,19}\b/g;
const PHONE = /\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g;
const SSN = /\b\d{3}-\d{2}-\d{4}\b/g;

export function redact(input) {
  if (input == null) return '';
  return String(input)
    .replace(EMAIL, '[email]')
    .replace(SSN, '[ssn]')
    .replace(CARD, '[card]')
    .replace(PHONE, '[phone]');
}

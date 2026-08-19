const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// Every separator here sits BETWEEN two digits rather than after one, so a run cannot swallow the
// space that follows it: `invoice 4242424242424242 for` used to redact to `invoice [card]for`.
// Dots are accepted alongside spaces and hyphens; people write cards and SSNs every which way.
const CARD = /\b\d(?:[ .-]?\d){12,18}\b/g;
const SSN = /\b\d{3}[ .-]?\d{2}[ .-]?\d{4}\b/g;

// The leading `+` has to be inside the match, so the boundary is a lookbehind rather than `\b`
// (which cannot sit between a space and a `+`). Otherwise `+1 (415) 555-0132` left `+[phone]`.
const PHONE = /(?<![\w])(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g;

export function redact(input) {
  if (input == null) return '';
  return String(input)
    .replace(EMAIL, '[email]')
    .replace(SSN, '[ssn]')
    .replace(CARD, '[card]')
    .replace(PHONE, '[phone]');
}

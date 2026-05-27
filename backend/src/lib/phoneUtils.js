/**
 * Phone number utilities for Iraqi numbers.
 * Normalizes, validates, and deduplicates phone numbers.
 */

const IRAQ_CODE = '964';

function normalizePhone(raw) {
  if (!raw) return null;
  let p = String(raw).replace(/[\s\-().+]/g, '');

  // Remove leading zeros
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith('0')) p = p.slice(1);

  // Already has country code
  if (p.startsWith(IRAQ_CODE)) return '+' + p;

  // Iraqi mobile starts with 7
  if (p.startsWith('7') && p.length === 10) return '+' + IRAQ_CODE + p;

  // Fallback: prepend Iraq code
  return '+' + IRAQ_CODE + p;
}

function isValidPhone(normalized) {
  if (!normalized) return false;
  // +964 followed by 10 digits
  return /^\+964\d{10}$/.test(normalized);
}

function deduplicatePhones(phones) {
  const seen = new Set();
  return phones.filter(p => {
    if (seen.has(p)) return false;
    seen.add(p);
    return true;
  });
}

module.exports = { normalizePhone, isValidPhone, deduplicatePhones };

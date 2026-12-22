/**
 * Shared input validation.
 *
 * Every validator returns `null` when the value is acceptable, or a short,
 * user-facing error message. Screens show that message inline / via Alert so a
 * bad value is rejected before it reaches the database.
 */

import { parseDateOfBirth } from './dates';

export const FIELD_LIMITS = {
  name: 50,
  email: 120,
  phone: 20,
  address: 200,
  text: 500,
  shortText: 120,
} as const;

/** Trims, collapses runs of whitespace and strips control characters. */
export function sanitizeText(value: string): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tooLong(value: string, max: number): boolean {
  return value.length > max;
}

/**
 * Normalises a person's name before validation or storage: trims the ends,
 * collapses repeated spaces/newlines and strips control characters.
 */
export function normalizeName(value: string): string {
  return sanitizeText(value);
}

/**
 * Names accept letters from every script, combining marks, spaces, hyphens and
 * straight/curly apostrophes.
 *
 * Unicode property escapes are not available in every JS engine (older Hermes
 * builds can reject them), so the pattern is feature-detected and falls back
 * to explicit ranges that cover Latin with accents and Arabic.
 */
const LATIN_RANGES =
  'A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F\\u1E00-\\u1EFF\\u0300-\\u036F';
const ARABIC_RANGES =
  '\\u0620-\\u063F\\u0641-\\u064A\\u064B-\\u065F\\u066E-\\u06D3\\u06D5' +
  '\\u06E5-\\u06E6\\u06EE-\\u06EF\\u06FA-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF';
const FALLBACK_NAME_PATTERN = new RegExp(
  `^[${LATIN_RANGES}${ARABIC_RANGES}][${LATIN_RANGES}${ARABIC_RANGES}\\s'’-]*$`
);

const NAME_PATTERN: RegExp = (() => {
  try {
    const unicodePattern = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M} '’-]*$", 'u');
    // Guard against engines that parse `\p` as a literal instead of throwing.
    if (unicodePattern.test('Ahmed عبد الله') && !unicodePattern.test('John123')) {
      return unicodePattern;
    }
  } catch {
    // Unicode property escapes are unsupported; use the explicit ranges below.
  }
  return FALLBACK_NAME_PATTERN;
})();

export function validateName(value: string, label: string, required = true): string | null {
  const name = normalizeName(value);

  if (!name) {
    return required ? `${label} is required.` : null;
  }
  if (tooLong(name, FIELD_LIMITS.name)) {
    return `${label} must be ${FIELD_LIMITS.name} characters or fewer.`;
  }
  if (!NAME_PATTERN.test(name)) {
    return 'Name can only contain letters, spaces, hyphens and apostrophes.';
  }

  return null;
}

export function validateOptionalText(
  value: string,
  label: string,
  max: number = FIELD_LIMITS.text
): string | null {
  const text = sanitizeText(value);
  if (!text) return null;
  if (tooLong(text, max)) {
    return `${label} must be ${max} characters or fewer.`;
  }
  return null;
}

export function validatePhone(value: string): string | null {
  const phone = sanitizeText(value);
  if (!phone) return 'Phone number is required.';
  if (tooLong(phone, FIELD_LIMITS.phone)) {
    return `Phone number must be ${FIELD_LIMITS.phone} characters or fewer.`;
  }
  if (!/^\+?[\d\s()-]{6,20}$/.test(phone)) {
    return 'Enter a valid phone number (digits, spaces, +, - and parentheses only).';
  }

  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) {
    return 'Phone number must contain between 6 and 15 digits.';
  }

  return null;
}

export function validateEmail(value: string): string | null {
  const email = sanitizeText(value);
  if (!email) return null; // optional in most forms
  if (tooLong(email, FIELD_LIMITS.email)) {
    return `Email must be ${FIELD_LIMITS.email} characters or fewer.`;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return 'Enter a valid email address.';
  }

  return null;
}

export function validateDateOfBirth(value: string): string | null {
  if (!sanitizeText(value)) return 'Date of birth is required.';
  if (!parseDateOfBirth(value)) {
    return 'Enter a valid date of birth as YYYY-MM-DD or DD/MM/YYYY.';
  }
  return null;
}

/** Password policy from prompt 1: at least 8 characters, a letter and a digit. */
export function validatePassword(value: string): string | null {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[A-Za-z]/.test(value)) return 'Password must include at least one letter.';
  if (!/\d/.test(value)) return 'Password must include at least one number.';
  return null;
}

/** Collects the first validation error from a list of results. */
export function firstError(...results: (string | null)[]): string | null {
  return results.find((result) => result !== null) ?? null;
}

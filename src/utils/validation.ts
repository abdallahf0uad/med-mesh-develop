/**
 * Shared input validation.
 *
 * Every validator returns `null` when the value is acceptable, or a short,
 * user-facing error message. Screens show that message inline / via Alert so a
 * bad value is rejected before it reaches the database.
 */

export const FIELD_LIMITS = {
  name: 60,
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
 * Names accept letters from every script, combining marks, spaces, periods,
 * hyphens and straight/curly apostrophes.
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
  `^[${LATIN_RANGES}${ARABIC_RANGES}][${LATIN_RANGES}${ARABIC_RANGES}\\s.'’-]*$`
);

const NAME_PATTERN: RegExp = (() => {
  try {
    const unicodePattern = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M}\\s.'’-]*$", 'u');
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
    return `${label} can only contain letters, spaces, periods, hyphens and apostrophes.`;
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

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/; // 1990-05-31
const SLASH_DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/; // 31/05/1990 or 05/31/1990

/**
 * Parses `YYYY-MM-DD`, `DD/MM/YYYY` or `MM/DD/YYYY` into a local date.
 *
 * Slash dates are ambiguous, so we resolve them by the values: if the first
 * number cannot be a month it must be the day (`15/01/1990`), if the second
 * cannot be a month the first must be (`01/15/1990`), and when both could be a
 * month we prefer `DD/MM/YYYY` (the format used by the forms' placeholders).
 */
export function parseDateInput(value: string): Date | null {
  const text = sanitizeText(value);

  const iso = ISO_DATE_PATTERN.exec(text);
  if (iso) {
    const [, year, month, day] = iso;
    return buildDate(Number(year), Number(month), Number(day));
  }

  const slashed = SLASH_DATE_PATTERN.exec(text);
  if (slashed) {
    const [, first, second, year] = slashed;
    const a = Number(first);
    const b = Number(second);

    // `01/15/1990` -> month 01, day 15 (US order), otherwise DD/MM.
    const looksLikeMonthFirst = a <= 12 && b > 12;
    const day = looksLikeMonthFirst ? b : a;
    const month = looksLikeMonthFirst ? a : b;

    return buildDate(Number(year), month, day);
  }

  return null;
}

function buildDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(year, month - 1, day);
  // Reject overflow such as 31/02/1990.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

const MAX_AGE_YEARS = 120;

export function validateDateOfBirth(value: string): string | null {
  if (!sanitizeText(value)) return 'Date of birth is required.';

  const date = parseDateInput(value);
  if (!date) return 'Enter a valid date as YYYY-MM-DD, DD/MM/YYYY or MM/DD/YYYY.';

  const today = new Date();
  if (date.getTime() > today.getTime()) {
    return 'Date of birth cannot be in the future.';
  }

  const oldest = new Date(
    today.getFullYear() - MAX_AGE_YEARS,
    today.getMonth(),
    today.getDate()
  );
  if (date.getTime() < oldest.getTime()) {
    return `Date of birth cannot be more than ${MAX_AGE_YEARS} years ago.`;
  }

  return null;
}

export function validateNewPassword(value: string): string | null {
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

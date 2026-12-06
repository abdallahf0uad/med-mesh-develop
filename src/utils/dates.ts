/**
 * Date helpers shared by the doctor and patient flows.
 *
 * Dates of birth are parsed by hand from their numeric parts instead of
 * `new Date(string)` / `Date.parse`, because Hermes (Android) and V8 (web)
 * disagree about many date strings. Everything here works in the local
 * calendar: no UTC conversion and therefore no off-by-one day when the device
 * timezone is not UTC.
 */

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export const MIN_BIRTH_YEAR = 1900;

/**
 * Parses a date of birth written as `YYYY-MM-DD` or `DD/MM/YYYY`.
 *
 * Returns `null` for malformed input, impossible calendar dates (31/02/2000),
 * dates in the future and years before 1900. The returned `Date` is built from
 * local numeric parts, so its day/month/year are exactly what the user typed.
 */
export function parseDateOfBirth(input: string): Date | null {
  const text = String(input ?? '').trim();
  if (!text) return null;

  let year: number;
  let month: number;
  let day: number;

  const iso = ISO_DATE_PATTERN.exec(text);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    const dmy = DMY_DATE_PATTERN.exec(text);
    if (!dmy) return null;
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  }

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (year < MIN_BIRTH_YEAR) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;

  // Local construction: month is 0-based in the Date constructor.
  const date = new Date(year, month - 1, day);

  // Reject overflow such as 31/02/2000 (JS would roll it into March).
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  const today = new Date();
  const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (date.getTime() > todayLocal.getTime()) return null;

  return date;
}

/** Formats a local date as `DD/MM/YYYY`. Returns an empty string if invalid. */
export function formatDate(value: Date | string | number): string {
  const date = toDate(value);
  if (!date) return '';
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Formats a local date and time as `DD/MM/YYYY HH:mm`. */
export function formatDateTime(value: Date | string | number): string {
  const date = toDate(value);
  if (!date) return '';
  return `${formatDate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** Serialises a date as a local `YYYY-MM-DD` string (for storage/display). */
export function toIsoDateString(value: Date | string | number): string {
  const date = toDate(value);
  if (!date) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function toDate(value: Date | string | number): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === 'string') {
    // Stored timestamps are ISO strings. Parse the date portion manually so
    // the local calendar day is preserved instead of shifting through UTC.
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
    if (isoMatch) {
      return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
    const dmy = DMY_DATE_PATTERN.exec(value.trim());
    if (dmy) {
      return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    }
    return null;
  }
  return null;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

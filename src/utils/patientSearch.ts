/**
 * Normalisation helpers for the index-backed patient search.
 *
 * PouchDB-find cannot run regular expressions, so we keep a single normalised
 * string on every patient document (`searchName`) and query it with a
 * `$gte` / `$lt` range. That range is served by the `patient-search-index`
 * declared in `src/database/types/pouchdb.ts`.
 */

/** Lower-case, collapse whitespace and strip common diacritics. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Build the normalised search key from a patient's name parts. */
export function buildPatientSearchName(patient: {
  firstName?: string;
  middleName?: string;
  lastName?: string;
}): string {
  return normalizeSearchText(
    [patient.firstName, patient.middleName, patient.lastName]
      .filter(Boolean)
      .join(' ')
  );
}

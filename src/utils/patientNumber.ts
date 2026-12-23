/**
 * Human-readable numeric patient identifier ("Patient ID" in the UI).
 *
 * Patients are stored in PouchDB under content-hash document IDs so sync and
 * deduplication stay deterministic. Users should not see that long hex string:
 * every patient gets a 9-digit numeric number (similar to a national ID), and
 * older patient documents without a stored number get a deterministic numeric
 * fallback derived from their document ID.
 */
import CryptoJS from 'crypto-js';
import { randomBytes } from '../security/random';

export const PATIENT_NUMBER_DIGITS = 9;
const MAX_EXCLUSIVE = 1_000_000_000;
const PATIENT_NUMBER_PATTERN = /^\d{9}$/;

/** Cryptographically random 9-digit number, uniformly distributed (no Math.random). */
export function generatePatientNumber(): string {
  for (;;) {
    const bytes = randomBytes(4);
    // 30 bits (0 .. 1,073,741,823); reject values above the 9-digit range so
    // there is no modulo bias. Expected iterations: ~1.07.
    const value = ((bytes[0] & 0x3f) << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3];
    if (value < MAX_EXCLUSIVE) {
      return String(value).padStart(PATIENT_NUMBER_DIGITS, '0');
    }
  }
}

export function isPatientNumber(value: unknown): value is string {
  return typeof value === 'string' && PATIENT_NUMBER_PATTERN.test(value);
}

/** Deterministic 9-digit fallback for patient documents created before patientNumber existed. */
export function derivePatientNumberFromId(id: string): string {
  const digest = CryptoJS.SHA256(String(id ?? '')).toString(CryptoJS.enc.Hex);
  const value = parseInt(digest.slice(0, 8), 16) % MAX_EXCLUSIVE;
  return String(value).padStart(PATIENT_NUMBER_DIGITS, '0');
}

/** Returns the numeric Patient ID shown to users. */
export function formatPatientId(
  patient: { _id?: string; patientNumber?: unknown } | null | undefined
): string {
  if (!patient) return '';
  if (isPatientNumber(patient.patientNumber)) return patient.patientNumber;
  if (patient._id) return derivePatientNumberFromId(patient._id);
  return '';
}

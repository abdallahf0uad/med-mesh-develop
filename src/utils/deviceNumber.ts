/**
 * Short numeric device identifier shown in the UI (Doctor dashboard).
 *
 * New profiles get an 8-digit numeric `deviceId` generated with secure RNG.
 * Existing profiles keep their original `deviceId` in PouchDB (so records and
 * `createdBy` links stay intact) and display a deterministic 8-digit fallback
 * derived from it.
 */
import CryptoJS from 'crypto-js';
import { randomBytes } from '../security/random';

export const DEVICE_NUMBER_DIGITS = 8;
const MAX_EXCLUSIVE = 100_000_000;
const DEVICE_NUMBER_PATTERN = /^\d{8}$/;

/** Cryptographically random 8-digit number, no Math.random. */
export function generateDeviceNumber(): string {
  for (;;) {
    const bytes = randomBytes(4);
    const value =
      (((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0);
    if (value < MAX_EXCLUSIVE) {
      return String(value).padStart(DEVICE_NUMBER_DIGITS, '0');
    }
  }
}

export function isDeviceNumber(value: unknown): value is string {
  return typeof value === 'string' && DEVICE_NUMBER_PATTERN.test(value);
}

/** Deterministic 8-digit fallback for legacy device IDs. */
export function deriveDeviceNumberFromId(id: string): string {
  const digest = CryptoJS.SHA256(String(id ?? '')).toString(CryptoJS.enc.Hex);
  const value = parseInt(digest.slice(0, 8), 16) % MAX_EXCLUSIVE;
  return String(value).padStart(DEVICE_NUMBER_DIGITS, '0');
}

/** Returns the 8-digit number displayed to users as the Device ID. */
export function formatDeviceId(deviceId: unknown): string {
  if (isDeviceNumber(deviceId)) return deviceId;
  if (typeof deviceId === 'string' && deviceId) return deriveDeviceNumberFromId(deviceId);
  return '';
}

/**
 * Shared content hashing for immutable medical records.
 *
 * This is the single implementation allowed to exist in the codebase:
 * - SHA-256 on every platform (crypto-js, so it works on React Native where
 *   `window.crypto.subtle` does not exist).
 * - Canonical serialisation: object keys are sorted recursively before
 *   stringifying, so two payloads with the same fields in different key
 *   insertion order produce the same digest.
 * - Throws instead of falling back to a weaker/colliding algorithm when the
 *   digest cannot be computed.
 */

import CryptoJS from 'crypto-js';

/**
 * Recursively sorts object keys (arrays keep their order) and returns the
 * plain value to serialise.
 */
function canonicalize(value: any): any {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }

  if (value && typeof value === 'object') {
    const result: Record<string, any> = {};
    for (const key of Object.keys(value).sort()) {
      result[key] = canonicalize((value as Record<string, any>)[key]);
    }
    return result;
  }

  return value;
}

/**
 * Computes the SHA-256 content hash of a document payload.
 *
 * The hash is computed over the canonical JSON serialisation of the content,
 * which makes the digest independent of object key insertion order.
 *
 * Throws when the digest cannot be computed - there is no fail-open fallback.
 */
export async function generateContentHash(content: any): Promise<string> {
  const canonical = canonicalize(content);
  const contentString = JSON.stringify(canonical);
  const hash = CryptoJS.SHA256(contentString).toString(CryptoJS.enc.Hex);

  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
    throw new Error('Content hashing failed.');
  }

  return hash;
}

/**
 * Deterministic document id for a record type + content hash:
 * `<type>_<sha256hex>`.
 */
export function generateDocumentId(type: string, contentHash: string): string {
  return `${type}_${contentHash}`;
}

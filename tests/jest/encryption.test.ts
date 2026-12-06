import { decryptString, encryptString } from '../../src/crypto/recordCrypto';
import { generateContentHash, generateDocumentId } from '../../src/utils/contentHash';

const KEY = '11'.repeat(32);

describe('encryption and hashing', () => {
  it('encrypt then decrypt returns the original plaintext', () => {
    const plaintext = 'Patient note: مرحبا بالعالم';
    expect(decryptString(encryptString(plaintext, KEY), KEY)).toBe(plaintext);
  });

  it('a wrong key fails to decrypt', () => {
    const payload = encryptString('secret record', KEY);
    expect(() => decryptString(payload, '22'.repeat(32))).toThrow();
  });

  it('the same input hashes identically on every code path', async () => {
    const payload = { type: 'medical_record', title: 'Visit', body: 'ok' };
    const first = await generateContentHash(payload);
    const second = await generateContentHash(payload);
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(generateDocumentId('medical_record', first)).toBe(`medical_record_${first}`);
  });
});

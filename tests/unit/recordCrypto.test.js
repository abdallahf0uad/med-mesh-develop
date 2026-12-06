#!/usr/bin/env node
/**
 * Unit tests for the record encryption module.
 *
 * `src/crypto/recordCrypto.ts` is transpiled in memory with the TypeScript
 * compiler (already a devDependency) so the real implementation is exercised,
 * not a copy of it.
 *
 * Run with: npm run test:crypto
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..', '..');
const cryptoModulePath = path.join(repoRoot, 'src', 'crypto', 'recordCrypto.ts');

function loadTypeScriptModule(filePath) {
  const source = fs.readFileSync(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
    fileName: filePath,
  });

  const loaded = new Module(filePath, module);
  loaded.filename = filePath;
  loaded.paths = Module._nodeModulePaths(path.dirname(filePath));
  loaded._compile(outputText, filePath);
  return loaded.exports;
}

const { encryptString, decryptString } = loadTypeScriptModule(cryptoModulePath);

function hexKey(byte) {
  return String(byte).padStart(2, '0').repeat(32);
}

const tests = [];
const isJest = typeof globalThis.test === 'function';
const test = isJest
  ? (name, fn) => globalThis.test(name, fn)
  : (name, fn) => tests.push({ name, fn });

test('encrypt/decrypt round trip restores the exact plaintext', () => {
  const key = hexKey('ab');
  const plaintext = JSON.stringify({
    patient: 'ليلى حسن',
    note: 'Allergic to penicillin — review before prescribing.',
    vitals: { systolic: 128, diastolic: 82, temperature: 37.1 },
  });

  const ciphertext = encryptString(plaintext, key);
  assert.notStrictEqual(ciphertext, plaintext);
  assert.strictEqual(decryptString(ciphertext, key), plaintext);
});

test('ciphertext does not contain a distinctive plaintext marker', () => {
  const key = hexKey('3f');
  const marker = 'PATIENT-SECRET-9f3a';
  const plaintext = `diagnosis: ${marker}`;

  const ciphertext = encryptString(plaintext, key);
  assert.ok(!ciphertext.includes(marker), 'ciphertext leaked the plaintext marker');
  assert.ok(!ciphertext.toLowerCase().includes('diagnosis'), 'ciphertext leaked the plaintext');
});

test('two encryptions of the same plaintext differ (random IV)', () => {
  const key = hexKey('01');
  const a = encryptString('same input', key);
  const b = encryptString('same input', key);
  assert.notStrictEqual(a, b);
});

test('modified ciphertext fails decryption', () => {
  const key = hexKey('77');
  const ciphertext = encryptString('immutable record', key);
  const parts = ciphertext.split(':');

  const tamperedHex = (parts[2][0] === 'a' ? 'b' : 'a') + parts[2].slice(1);
  const tampered = [parts[0], parts[1], tamperedHex, parts[3]].join(':');

  assert.throws(() => decryptString(tampered, key), /integrity/i);
});

test('modified MAC fails decryption', () => {
  const key = hexKey('99');
  const ciphertext = encryptString('immutable record', key);
  const parts = ciphertext.split(':');
  const tamperedMac = (parts[3][0] === 'a' ? 'b' : 'a') + parts[3].slice(1);

  assert.throws(
    () => decryptString([parts[0], parts[1], parts[2], tamperedMac].join(':'), key),
    /integrity/i
  );
});

test('a different key cannot decrypt', () => {
  const ciphertext = encryptString('confidential', hexKey('10'));
  assert.throws(() => decryptString(ciphertext, hexKey('11')), /integrity/i);
});

test('malformed payload is rejected', () => {
  const key = hexKey('22');
  assert.throws(() => decryptString('not-ciphertext', key), /Invalid ciphertext/);
  assert.throws(() => decryptString('mm1:zz:zz:zz', key), /Invalid ciphertext/);
});

test('invalid key material is rejected', () => {
  assert.throws(() => encryptString('x', 'short'), /Invalid encryption key/);
  assert.throws(() => encryptString('x', 'z'.repeat(64)), /Invalid encryption key/);
});

test('empty plaintext round trips', () => {
  const key = hexKey('44');
  assert.strictEqual(decryptString(encryptString('', key), key), '');
});

if (!isJest) {
  let failures = 0;

  for (const { name, fn } of tests) {
    try {
      fn();
      console.log(`  PASS  ${name}`);
    } catch (error) {
      failures += 1;
      console.error(`  FAIL  ${name}`);
      console.error(`        ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log(`\nrecordCrypto: ${tests.length - failures}/${tests.length} passed`);
  process.exit(failures === 0 ? 0 : 1);
}

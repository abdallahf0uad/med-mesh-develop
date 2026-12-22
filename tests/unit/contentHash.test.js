#!/usr/bin/env node
/**
 * Unit tests for the shared content hashing module.
 *
 * `src/utils/contentHash.ts` is transpiled in memory with the TypeScript
 * compiler (already a devDependency) so the real implementation is exercised,
 * not a copy of it.
 *
 * Run with: npm run test:contentHash
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..', '..');
const contentHashModulePath = path.join(repoRoot, 'src', 'utils', 'contentHash.ts');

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

const { generateContentHash, generateDocumentId } = loadTypeScriptModule(contentHashModulePath);

const tests = [];
const isJest = typeof globalThis.test === 'function';
const test = isJest
  ? (name, fn) => globalThis.test(name, fn)
  : (name, fn) => tests.push({ name, fn });

test('generateContentHash returns the exact SHA-256 hex digest', async () => {
  const hash = await generateContentHash({ a: 1, b: 2 });
  assert.strictEqual(
    hash,
    '43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777'
  );
});

test('generateContentHash uses SHA-256 (64 hex chars) for any payload', async () => {
  const hash = await generateContentHash({ hello: 'world' });
  assert.strictEqual(typeof hash, 'string');
  assert.strictEqual(hash.length, 64);
  assert.match(hash, /^[a-f0-9]{64}$/);
});

test('generateContentHash is invariant to object key order', async () => {
  const hashA = await generateContentHash({ b: 2, a: 1 });
  const hashB = await generateContentHash({ a: 1, b: 2 });
  assert.strictEqual(hashA, hashB);
});

test('generateContentHash changes when any field changes', async () => {
  const hashA = await generateContentHash({ patientId: 'p1', title: 'T', content: 'C' });
  const hashB = await generateContentHash({ patientId: 'p1', title: 'T', content: 'X' });
  assert.notStrictEqual(hashA, hashB);
});

test('generateDocumentId builds type_hash identifiers', async () => {
  const hash = await generateContentHash({ a: 1 });
  assert.strictEqual(generateDocumentId('medical_record', hash), `medical_record_${hash}`);
});

if (!isJest) {
  let failures = 0;

  (async () => {
    for (const { name, fn } of tests) {
      try {
        await fn();
        console.log(`  PASS  ${name}`);
      } catch (error) {
        failures += 1;
        console.error(`  FAIL  ${name}`);
        console.error(`        ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    console.log(`\ncontentHash: ${tests.length - failures}/${tests.length} passed`);
    process.exit(failures === 0 ? 0 : 1);
  })();
}

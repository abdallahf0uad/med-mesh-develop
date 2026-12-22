#!/usr/bin/env node
/**
 * Unit tests for the shared name/date/password validators.
 *
 * The real TypeScript module is transpiled in memory so the app and the tests
 * run exactly the same rule. `validation.ts` imports `./dates`, so a small
 * `.ts` require hook is registered for transitive imports.
 * Run with: npm run test:validation
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..', '..');
const validationModulePath = path.join(repoRoot, 'src', 'utils', 'validation.ts');

// Allow `require('./dates')` inside a transpiled TS module to resolve dates.ts.
require.extensions['.ts'] = function (loaded, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
    fileName: filename,
  });
  loaded._compile(outputText, filename);
};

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

const { validateName, normalizeName, validatePassword } = loadTypeScriptModule(validationModulePath);

const tests = [];
const isJest = typeof globalThis.test === 'function';
const test = isJest
  ? (name, fn) => globalThis.test(name, fn)
  : (name, fn) => tests.push({ name, fn });

// Required acceptance cases from task 4.
const acceptedNames = ['Ahmad', 'Abdallah', 'عبدالله', 'محمد علي', 'Mary-Anne', "O'Brien"];

for (const name of acceptedNames) {
  test(`accepts ${JSON.stringify(name)}`, () => {
    assert.strictEqual(validateName(name, 'First name'), null);
  });
}

// Required rejection cases from task 4.
const rejectedNames = ['', '  ', '12345', 'John3', '<script>'];

for (const name of rejectedNames) {
  test(`rejects ${JSON.stringify(name)}`, () => {
    assert.notStrictEqual(validateName(name, 'First name'), null);
  });
}

test('trims and collapses whitespace before validating', () => {
  assert.strictEqual(validateName('  عبد   الله  ', 'First name'), null);
  assert.strictEqual(normalizeName('  Jean   Luc  '), 'Jean Luc');
});

test('accepts curly apostrophes but rejects periods', () => {
  assert.strictEqual(validateName('O’Brien', 'Last name'), null);
  assert.notStrictEqual(validateName('Dr. Sam', 'First name'), null);
});

test('returns the exact user-facing name error message', () => {
  assert.strictEqual(
    validateName('John3', 'First name'),
    'Name can only contain letters, spaces, hyphens and apostrophes.'
  );
});

test('rejects names longer than 50 characters', () => {
  assert.notStrictEqual(validateName('A'.repeat(51), 'First name'), null);
  assert.strictEqual(validateName('A'.repeat(50), 'First name'), null);
});

test('validatePassword enforces the prompt-1 policy', () => {
  assert.strictEqual(validatePassword('abd123123'), null);
  assert.notStrictEqual(validatePassword('short1'), null); // < 8 chars
  assert.notStrictEqual(validatePassword('12345678'), null); // no letter
  assert.notStrictEqual(validatePassword('abcdefgh'), null); // no number
  assert.notStrictEqual(validatePassword(''), null);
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

  console.log(`\nvalidation: ${tests.length - failures}/${tests.length} passed`);
  process.exit(failures === 0 ? 0 : 1);
}

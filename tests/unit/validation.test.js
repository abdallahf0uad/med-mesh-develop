#!/usr/bin/env node
/**
 * Unit tests for the shared name validator.
 *
 * The real TypeScript module is transpiled in memory so the app and the tests
 * run exactly the same rule. Run with: npm run test:validation
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..', '..');
const validationModulePath = path.join(repoRoot, 'src', 'utils', 'validation.ts');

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

const { validateName, normalizeName } = loadTypeScriptModule(validationModulePath);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const acceptedNames = ['Ahmed', 'عبد الله', 'Jean-Luc', "O'Brien", 'Dr. Sam'];

for (const name of acceptedNames) {
  test(`accepts ${JSON.stringify(name)}`, () => {
    assert.strictEqual(validateName(name, 'First name'), null);
  });
}

const rejectedNames = ['', '  ', 'John123', '<script>'];

for (const name of rejectedNames) {
  test(`rejects ${JSON.stringify(name)}`, () => {
    assert.notStrictEqual(validateName(name, 'First name'), null);
  });
}

test('trims and collapses whitespace before validating', () => {
  assert.strictEqual(validateName('  عبد   الله  ', 'First name'), null);
  assert.strictEqual(normalizeName('  Jean   Luc  '), 'Jean Luc');
});

test('accepts curly apostrophes and periods', () => {
  assert.strictEqual(validateName('O’Brien', 'Last name'), null);
  assert.strictEqual(validateName('Dr. Sam', 'First name'), null);
});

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

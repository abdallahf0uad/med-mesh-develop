#!/usr/bin/env node
/**
 * Unit tests for the shared date-of-birth helpers.
 *
 * `src/utils/dates.ts` is transpiled in memory with the TypeScript compiler so
 * the real implementation is exercised, not a copy of it.
 *
 * Run with: npm run test:dates
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..', '..');
const datesModulePath = path.join(repoRoot, 'src', 'utils', 'dates.ts');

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

const { parseDateOfBirth, formatDate } = loadTypeScriptModule(datesModulePath);

const tests = [];
const isJest = typeof globalThis.test === 'function';
const test = isJest
  ? (name, fn) => globalThis.test(name, fn)
  : (name, fn) => tests.push({ name, fn });

function assertYmd(date, year, month, day) {
  assert.ok(date instanceof Date, 'expected a Date instance');
  assert.strictEqual(date.getFullYear(), year);
  assert.strictEqual(date.getMonth(), month - 1); // Date months are 0-based
  assert.strictEqual(date.getDate(), day);
}

// --- Required acceptance cases -------------------------------------------
test('accepts leap day 2000-02-29', () => {
  assertYmd(parseDateOfBirth('2000-02-29'), 2000, 2, 29);
});

test('rejects 29/02/2001 (2001 is not a leap year)', () => {
  assert.strictEqual(parseDateOfBirth('29/02/2001'), null);
});

test('rejects 31/04/2000 (April has 30 days)', () => {
  assert.strictEqual(parseDateOfBirth('31/04/2000'), null);
});

test('rejects a future date', () => {
  assert.strictEqual(parseDateOfBirth('2999-01-01'), null);
});

test('parses 05/12/1999 as 5 December 1999 (no timezone shift)', () => {
  assertYmd(parseDateOfBirth('05/12/1999'), 1999, 12, 5);
});

test('parses ISO 1999-12-05 as 5 December 1999', () => {
  assertYmd(parseDateOfBirth('1999-12-05'), 1999, 12, 5);
});

// --- Additional edge cases ------------------------------------------------
test('rejects malformed and empty input', () => {
  assert.strictEqual(parseDateOfBirth(''), null);
  assert.strictEqual(parseDateOfBirth('   '), null);
  assert.strictEqual(parseDateOfBirth('not a date'), null);
  assert.strictEqual(parseDateOfBirth('1999/12/05'), null);
  assert.strictEqual(parseDateOfBirth('5-12-1999'), null);
});

test('rejects impossible month/day values', () => {
  assert.strictEqual(parseDateOfBirth('2000-13-01'), null);
  assert.strictEqual(parseDateOfBirth('2000-00-10'), null);
  assert.strictEqual(parseDateOfBirth('2000-01-00'), null);
  assert.strictEqual(parseDateOfBirth('2000-01-32'), null);
});

test('rejects years before 1900', () => {
  assert.strictEqual(parseDateOfBirth('1899-12-31'), null);
  assertYmd(parseDateOfBirth('1900-01-01'), 1900, 1, 1);
});

test('formatDate renders DD/MM/YYYY in the local calendar', () => {
  assert.strictEqual(formatDate(new Date(1999, 11, 5)), '05/12/1999');
  assert.strictEqual(formatDate('1999-12-05'), '05/12/1999');
  assert.strictEqual(formatDate('05/12/1999'), '05/12/1999');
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

  console.log(`\ndates: ${tests.length - failures}/${tests.length} passed`);
  process.exit(failures === 0 ? 0 : 1);
}

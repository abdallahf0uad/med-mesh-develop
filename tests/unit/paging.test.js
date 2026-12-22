#!/usr/bin/env node
/**
 * PROMPT 5 - paged reads over 5,000 documents.
 *
 * The real `DatabaseService` is transpiled in memory and given an in-memory
 * PouchDB double, so the cursor maths (`allDocs` startkey/skip and Mango
 * bookmarks) is exercised without booting the app or a native adapter.
 *
 * Run with: npm run test:paging
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..', '..');
const servicePath = path.join(repoRoot, 'src', 'database', 'services', 'PouchDatabaseService.ts');
const moduleCache = new Map();
const isJest = typeof globalThis.test === 'function';

function resolveTs(candidate) {
  const attempts = [candidate, `${candidate}.ts`, path.join(candidate, 'index.ts')];
  for (const attempt of attempts) {
    if (fs.existsSync(attempt) && fs.statSync(attempt).isFile()) {
      return attempt;
    }
  }
  throw new Error(`Cannot resolve ${candidate}`);
}

function loadTs(filePath) {
  if (moduleCache.has(filePath)) return moduleCache.get(filePath).exports;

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

  const nodeRequire = loaded.require.bind(loaded);
  loaded.require = (request) => {
    if (request.startsWith('.')) {
      return loadTs(resolveTs(path.resolve(path.dirname(filePath), request)));
    }
    return nodeRequire(request);
  };

  moduleCache.set(filePath, loaded);
  loaded._compile(outputText, filePath);
  return loaded.exports;
}

function sha256(value) {
  return require('crypto').createHash('sha256').update(value).digest('hex');
}

const PATIENTS = [];
for (let i = 0; i < 5000; i += 1) {
  const firstName = `Patient${i}`;
  const lastName = `Surname${i % 251}`;
  PATIENTS.push({
    _id: `patient_${sha256(`patient-${i}`)}`,
    type: 'patient',
    firstName,
    lastName,
    searchName: `${firstName} ${lastName}`.toLowerCase(),
    createdAt: new Date(1700000000000 + i * 1000).toISOString(),
  });
}
PATIENTS.sort((a, b) => (a._id < b._id ? -1 : 1));

const RECORDS = [];
for (let i = 0; i < 5000; i += 1) {
  RECORDS.push({
    _id: `medical_record_${sha256(`record-${i}`)}`,
    type: 'medical_record',
    patientId: 'patient_one',
    title: `Record ${i}`,
    content: `Body ${i}`,
    syncStatus: i % 2 === 0 ? 'synced' : 'local',
    createdAt: new Date(1700000000000 + i * 1000).toISOString(),
  });
}

function matchesSelector(doc, selector) {
  return Object.entries(selector).every(([field, condition]) => {
    const value = doc[field];
    if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
      if ('$gte' in condition && !(value >= condition.$gte)) return false;
      if ('$lt' in condition && !(value < condition.$lt)) return false;
      return true;
    }
    return value === condition;
  });
}

function compareBy(sort) {
  return (a, b) => {
    for (const clause of sort) {
      const [field, direction] = Object.entries(clause)[0];
      const av = a[field];
      const bv = b[field];
      if (av === bv) continue;
      const result = av > bv ? 1 : -1;
      return direction === 'desc' ? -result : result;
    }
    return 0;
  };
}

function createFakeDb() {
  return {
    async allDocs(options) {
      const { startkey, endkey, skip = 0, limit, include_docs } = options;
      const rows = PATIENTS.filter((doc) => doc._id >= startkey && doc._id < endkey).sort(
        (a, b) => (a._id < b._id ? -1 : 1)
      );
      const sliced = rows.slice(skip, limit ? skip + limit : undefined);
      return {
        rows: sliced.map((doc) => ({
          id: doc._id,
          key: doc._id,
          value: { rev: '1' },
          doc: include_docs ? doc : undefined,
        })),
      };
    },

    async find(query) {
      const { selector, sort = [], limit, bookmark } = query;
      const offset = bookmark ? Number(bookmark) : 0;
      const docs = [...PATIENTS, ...RECORDS]
        .filter((doc) => matchesSelector(doc, selector))
        .sort(compareBy(sort));
      const page = docs.slice(offset, offset + limit);
      return { docs: page, bookmark: String(offset + page.length) };
    },
  };
}

async function collectPages(fetchPage) {
  const seen = new Set();
  let cursor = null;
  let pages = 0;
  let maxPage = 0;
  let total = 0;

  for (;;) {
    const result = await fetchPage(cursor);
    if (result.items.length === 0) break;

    pages += 1;
    maxPage = Math.max(maxPage, result.items.length);
    total += result.items.length;

    for (const item of result.items) {
      assert(!seen.has(item._id), `Duplicate document across pages: ${item._id}`);
      seen.add(item._id);
    }

    cursor = result.nextCursor;
    if (!result.hasMore || !cursor) break;
    assert(pages < 1000, 'Paging did not terminate');
  }

  return { total, pages, maxPage };
}

async function main() {
  const { DatabaseService } = loadTs(servicePath);
  const service = new DatabaseService('paging_test');
  service.db = createFakeDb();

  // 1. allDocs prefix paging (patients).
  const patientPages = await collectPages(async (cursor) => {
    const page = await service.getAllDocsPage({
      prefix: 'patient_',
      limit: 20,
      startAfterId: cursor,
    });
    return {
      items: page.docs,
      nextCursor: page.lastId,
      hasMore: page.hasMore && !!page.lastId,
    };
  });

  assert.strictEqual(patientPages.total, 5000);
  assert.strictEqual(patientPages.pages, 250);
  assert(patientPages.maxPage <= 20);

  // 2. Index-backed search paging (Mango bookmark).
  const searchQuery = 'patient42';
  const searchPages = await collectPages(async (cursor) => {
    const page = await service.findDocumentsPage(
      {
        type: 'patient',
        searchName: { $gte: searchQuery, $lt: `${searchQuery}\ufff0` },
      },
      { limit: 20, bookmark: cursor, sort: [{ searchName: 'asc' }] }
    );
    return {
      items: page.docs,
      nextCursor: page.bookmark,
      hasMore: page.hasMore && !!page.bookmark,
    };
  });

  assert(searchPages.total > 0);
  assert(searchPages.maxPage <= 20);

  // 3. Records for one patient, newest first.
  const recordPages = await collectPages(async (cursor) => {
    const page = await service.findDocumentsPage(
      { type: 'medical_record', patientId: 'patient_one' },
      { limit: 20, bookmark: cursor, sort: [{ createdAt: 'desc' }] }
    );
    return {
      items: page.docs,
      nextCursor: page.bookmark,
      hasMore: page.hasMore && !!page.bookmark,
    };
  });

  assert.strictEqual(recordPages.total, 5000);
  assert.strictEqual(recordPages.pages, 250);
  assert(recordPages.maxPage <= 20);

  console.log(
    `  PASS  patients: ${patientPages.total} docs / ${patientPages.pages} pages (max ${patientPages.maxPage})`
  );
  console.log(
    `  PASS  search "${searchQuery}": ${searchPages.total} docs / ${searchPages.pages} pages (max ${searchPages.maxPage})`
  );
  console.log(
    `  PASS  records: ${recordPages.total} docs / ${recordPages.pages} pages (max ${recordPages.maxPage})`
  );
}

if (isJest) {
  globalThis.test(
    'pages 5,000 patients/search results/records 20 at a time without duplicates',
    main
  );
} else {
  main()
    .then(() => {
      console.log('\npaging: 3/3 passed');
    })
    .catch((error) => {
      console.error('\npaging: FAILED');
      console.error(error);
      process.exit(1);
    });
}

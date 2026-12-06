#!/usr/bin/env node
/**
 * PROMPT 5 - dev-only performance seed.
 *
 * This script is NOT imported by the app, so it never enters the Metro bundle.
 * It generates 5,000 deterministic patient documents (NDJSON) that can be
 * imported into the development database, and it can verify the cursor maths
 * used by `DatabaseService.getAllDocsPage` without booting the app.
 *
 * Usage:
 *   node scripts/seed-perf.js              # write .seed/patients.ndjson
 *   node scripts/seed-perf.js --verify     # check 20-doc paging over 5,000 rows
 *   SEED_COUNT=1000 node scripts/seed-perf.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COUNT = Number(process.env.SEED_COUNT || 5000);
const PAGE_SIZE = 20;
const OUTPUT_DIR = path.join(__dirname, '..', '.seed');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'patients.ndjson');

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function normalizeSearchText(value) {
  return value
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildPatient(index) {
  const firstName = `Patient${index}`;
  const middleName = index % 3 === 0 ? `Mid${index % 17}` : undefined;
  const lastName = `Surname${index % 251}`;
  const now = new Date(1700000000000 + index * 1000).toISOString();
  const searchName = normalizeSearchText(
    [firstName, middleName, lastName].filter(Boolean).join(' ')
  );

  return {
    _id: `patient_${sha256(`seed-${index}`)}`,
    type: 'patient',
    firstName,
    ...(middleName ? { middleName } : {}),
    lastName,
    patientIdentifiers: [
      { type: 'medical_id', value: `MRN-${String(index).padStart(6, '0')}` },
    ],
    recordCount: 0,
    createdBy: 'seed_script',
    searchName,
    createdAt: now,
    updatedAt: now,
  };
}

function writeSeed() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const stream = fs.createWriteStream(OUTPUT_FILE, { encoding: 'utf8' });

  for (let i = 0; i < COUNT; i += 1) {
    stream.write(`${JSON.stringify(buildPatient(i))}\n`);
  }

  stream.end(() => {
    console.log(`Wrote ${COUNT} patients to ${OUTPUT_FILE}`);
    console.log('Import this NDJSON into the dev database (bulk_docs) to test scrolling.');
  });
}

/**
 * Mirrors DatabaseService.getAllDocsPage:
 *   startkey = cursor || prefix
 *   skip     = cursor ? 1 : 0
 *   limit    = PAGE_SIZE + 1 (probe row)
 */
function verifyPaging() {
  const ids = [];
  for (let i = 0; i < COUNT; i += 1) {
    ids.push(buildPatient(i)._id);
  }
  ids.sort(); // allDocs returns documents ordered by _id

  const prefix = 'patient_';
  const endkey = `${prefix}\ufff0`;
  let cursor = null;
  let pages = 0;
  let collected = 0;
  let maxPageSize = 0;
  const seen = new Set();

  for (;;) {
    const startkey = cursor || prefix;
    const skip = cursor ? 1 : 0;
    const rows = ids
      .filter((id) => id >= startkey && id < endkey)
      .slice(skip, skip + PAGE_SIZE + 1);

    const hasMore = rows.length > PAGE_SIZE;
    const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
    if (page.length === 0) break;

    for (const id of page) {
      if (seen.has(id)) {
        throw new Error(`Duplicate id across pages: ${id}`);
      }
      seen.add(id);
    }

    pages += 1;
    collected += page.length;
    maxPageSize = Math.max(maxPageSize, page.length);
    cursor = page[page.length - 1];
    if (!hasMore) break;
  }

  if (collected !== COUNT) {
    throw new Error(`Expected ${COUNT} patients, collected ${collected}`);
  }
  if (maxPageSize > PAGE_SIZE) {
    throw new Error(`Page exceeded limit: ${maxPageSize} > ${PAGE_SIZE}`);
  }

  // Index-backed search simulation: searchName prefix range.
  const sample = buildPatient(4242);
  const query = 'patient42';
  const matches = [];
  for (let i = 0; i < COUNT; i += 1) {
    const patient = buildPatient(i);
    if (
      patient.searchName >= query &&
      patient.searchName < `${query}\ufff0`
    ) {
      matches.push(patient);
    }
  }
  if (matches.length === 0) {
    throw new Error('Search simulation returned no matches');
  }

  console.log(`Paging OK: ${collected} patients in ${pages} pages (max ${maxPageSize}/page)`);
  console.log(`Search OK: prefix "${query}" matched ${matches.length} seeded patients`);
  console.log(`Sample search key: ${sample.searchName}`);
}

if (process.argv.includes('--verify')) {
  verifyPaging();
} else {
  writeSeed();
}

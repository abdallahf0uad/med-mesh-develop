# Test migration notes (PROMPT 6)

## Removed tests and why

These tests were **deleted** because prompts 1–4 removed the code they targeted.
Keeping them would fail at import time, not because of a product regression.

- `src/__tests__/sync.test.ts` — imported the pre-PROMPT-2 document shape
  (`patientName`, `content.type`, `isEncrypted`) and the old global singleton DB.
  Sync behaviour is now covered by `tests/jest/sync.test.ts`.
- `tests/integration/SyncIntegration.test.ts` — imported removed repository
  paths (`repositories/PatientRepository`, `MedicalRecordRepository`) and a
  `TestDatabase` helper that no longer matches unified storage.
- `tests/unit/PatientRepository.test.ts` — same removed repository path and
  pre-PROMPT-2 `createPatient(name, userId)` API.
- `tests/unit/MedicalRecordRepository.test.ts` — same removed repository path.
- `tests/unit/UserRepository.test.ts` — same removed repository path.
- `tests/performance/PerformanceTestSuite.ts`, `tests/performance/StressTestRunner.ts`,
  `src/__tests__/performance/StoragePerformanceTest.ts` — used the pre-PROMPT-2
  `User.name`, `Patient.id` and old repository overloads, so they no longer
  type-check. Performance paging is now covered by `tests/unit/paging.test.js`
  and `tests/jest/storage.test.ts`.
- `tests/helpers/TestDatabase.ts`, `tests/helpers/TestReporter.ts`,
  `tests/helpers/TestValidator.ts`, `tests/mocks/MedicalDataGenerator.ts` — only
  used by the deleted suites above (and imported a now-missing `@faker-js/faker`).

## Kept but not run by Jest

The standalone Node scripts under `tests/unit/*.test.js` are still available via
`npm run test:dates`, `test:validation`, `test:crypto`, `test:contentHash`,
`test:paging` and `test:unit`. They transpile TypeScript in memory with their own
loader, which conflicts with Jest's module registry, so `npm test` (Jest) does not
collect them. Their coverage is reproduced by the Jest suites in `tests/jest/`:

- `tests/jest/shared-utils.test.ts` — dates and validation
- `tests/jest/encryption.test.ts` — encryption and hashing
- `tests/jest/storage.test.ts` — CRUD and 20-by-20 paging
- `tests/jest/auth.test.ts` — password gate and sync cancellation
- `tests/jest/sync.test.ts` — double-start guard and logout cancel
- `tests/jest/list-screens.test.tsx` — doctor/patient list rows and empty states

## Product bug found while writing the storage test

`DatabaseService.createImmutableRecord()` used to copy `_rev` and timestamps
from the previous revision into the new document. PouchDB rejected that `put`
with a 409 conflict, so editing a medical record failed. The method now strips
those fields before writing the new immutable version.

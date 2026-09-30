# Patient Medical Records — Parity with Doctor View

**Date:** 2026-05-20
**Status:** Approved, ready for implementation plan

## Goal

Bring `app/patient/medical-records.tsx` up to feature parity with `app/doctor/patient-details.tsx` for browsing medical records: day-grouped list, "Last 5" quick filter, full set of sort options, and sentence-match search modal with keyword highlighting on the detail screen.

## Non-Goals

- Extracting a shared `RecordList` component. The doctor's `patient-details.tsx` is 1468 lines and would benefit from refactoring, but doing so risks regressing the doctor flow we just stabilized with the Maestro E2E suite (PR #24). Defer the shared-component extraction to a separate task.
- Adding `recordType` (diagnosis/prescription/test/note) filter chips. Useful but out of scope for this change.
- Visual redesign / timeline view.

## Current State

`app/patient/medical-records.tsx` already supports:
- Text search via a modal (simple `String.includes`)
- Filter by sync status: All / Synced Only / Local Only
- Sort by Date (newest first) and Title (A–Z)
- Flat `FlatList` rendering

`app/doctor/patient-details.tsx` additionally supports:
- Records grouped by day with date headers
- "Last 5" quick filter
- Sort by Title (Z–A) and Date (oldest first)
- Sentence-match search modal: for each matching record, lists up to 3 matching sentences with the keyword highlighted
- Clicking a search result navigates to `record-detail?id=<id>&highlight=<keyword>`

`app/doctor/record-detail.tsx` reads `params.highlight` and visually highlights the keyword inside the record content. `app/patient/record-detail.tsx` does not.

## Changes

### 1. `app/patient/medical-records.tsx`

- **Day-grouping:** after `getFilteredAndSortedRecords()`, reduce the result into a `{ [dateKey]: MedicalRecordDocument[] }` map keyed by `new Date(record.createdAt).toDateString()`. Iterate the map and render each bucket with a header (`Today`, `Yesterday`, or `Mon, 20 May 2026`) followed by its records. Replace the existing `FlatList` with a `ScrollView` containing these grouped sections (matches the doctor view's pattern).
- **Filter menu expansion:** add a "QUICK FILTERS" section above the existing "FILTER BY STATUS" section. Single option for now: `Last 5 Records`. When active, overrides status filter and shows only the 5 most-recent records by date.
- **Sort menu expansion:** add `Date (Oldest First)` and `Title (Z–A)` options. Internally `sortBy` becomes `'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'` (rename for clarity).
- **Search modal upgrade:** replace the current simple-include search with the doctor's sentence-match algorithm:
  1. Reject queries with fewer than 2 characters.
  2. For each record, split `record.content` on `/[.!?\n]+/`, filter to non-empty sentences.
  3. Collect sentences where `sentence.toLowerCase().includes(query.toLowerCase())`, up to 3 per record.
  4. Render results as a list of `{ recordTitle, matches: [{ text, keyword }] }`.
  5. Tapping a result navigates to `/patient/record-detail?id=<recordId>&highlight=<encodeURIComponent(query)>`.

### 2. `app/patient/record-detail.tsx`

Today this screen uses a hard-coded mock dict keyed by `id='1'..'4'`. To make the highlight feature meaningful against real search results, migrate it to load from PouchDB first, then add highlight support.

- **Migrate to PouchDB:** load the record via `new PouchMedicalRecordRepository().getRecord(params.id as string)` in a `useEffect`. Show a loading state, then render the real `record.title`, `record.content`, `record.createdAt`, `record.syncStatus`. Drop the mock `getRecordData` function and the four hard-coded plaintext blocks.
- **Highlight support:** read `const highlightKeyword = params.highlight as string || '';`. When set, render the content via a local `HighlightedText` component (port the existing pattern from `app/doctor/record-detail.tsx` — same component code + same `highlightedText` style). Duplicate locally rather than refactor across files (keeps doctor view untouched).
- **Scroll-to-highlight:** when navigated with `highlight`, scroll the first highlighted occurrence into view via `onLayout` (same as doctor view).

## Data Flow

```
patient/medical-records.tsx
  loadMedicalRecords() → medicalRecords[]
  → getFilteredAndSortedRecords()    [filter + sort]
  → groupRecordsByDay()              [new]
  → render day buckets with records  [new ScrollView structure]

  search modal
    → handleSearch(query)            [new sentence-match logic]
    → results state                  [new structure]
    → tap result
    → router.push("/patient/record-detail?id=…&highlight=…")

patient/record-detail.tsx
  → read params.id, params.highlight [new highlight read]
  → load record
  → render content via HighlightedText if highlight present [new]
```

## Testing

### Local

1. Sign up as a patient.
2. Add at least 5 records on different days (today, yesterday, and an older date — use the debug screen or backdate via the in-app form).
3. Open Medical Records:
   - Verify day-bucket headers appear and records group correctly.
   - Open filter menu → tap "Last 5 Records" → list collapses to 5.
   - Toggle through all four sort options → list reorders correctly.
4. Open search:
   - Type a 1-char query → no results / blank state.
   - Type a 2+ char query that appears in 2+ records → see grouped results with matching sentences.
   - Tap a result → record-detail opens with the keyword visually highlighted.

### Maestro

Extend `.maestro/patient-persistence.yaml` (or add `.maestro/patient-record-search.yaml`) with steps:
1. From patient dashboard, tap Medical Records.
2. Assert day-header text is visible (e.g. `Today`).
3. Tap Search, input a known keyword, assert at least one result row.
4. Tap a result, assert record-detail opens and the keyword is rendered.

Keep changes additive — do not modify existing passing flows.

## Risks

- **Doctor view untouched:** all changes are confined to `app/patient/*`. The doctor flow that the Maestro suite covers is unaffected.
- **Local data needed for testing:** day-grouping is hard to validate without records on different dates. Mitigation: use the debug screen or temporarily backdate `createdAt` via the dev DB tools.
- **Sentence-split regex correctness:** `/[.!?\n]+/` is a naive splitter that mishandles abbreviations ("Dr. Smith"). Doctor view already uses it; matching behaviour is acceptable for parity.

## Out of Scope (deferred)

- Shared `RecordList` component
- `recordType` filter chips
- Smarter sentence splitter
- Per-record-type icons / colour coding

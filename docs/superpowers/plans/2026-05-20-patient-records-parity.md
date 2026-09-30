# Patient Records Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring `app/patient/medical-records.tsx` and `app/patient/record-detail.tsx` to feature parity with the doctor view — day-grouping, Last 5 quick filter, expanded sort options, sentence-match search modal with keyword highlight; migrate patient record-detail off mock data to PouchDB.

**Architecture:** All changes confined to `app/patient/*`. No shared component extraction (keeps the doctor flow stable). Patterns ported from `app/doctor/patient-details.tsx` and `app/doctor/record-detail.tsx`. New Maestro flow for E2E coverage.

**Tech Stack:** React Native + Expo, expo-router, PouchDB via `PouchMedicalRecordRepository`, `date-fns` for date formatting, Maestro for E2E.

**Spec:** `docs/superpowers/specs/2026-05-20-patient-records-parity-design.md`

---

## File Structure

| Path | Action | Responsibility |
|---|---|---|
| `app/patient/medical-records.tsx` | Modify | List screen — add day-grouping, Last 5 quick filter, two new sort options, sentence-match search modal |
| `app/patient/record-detail.tsx` | Modify | Detail screen — replace mock data with PouchDB load; add `HighlightedText` component reading `?highlight=` |
| `.maestro/patient-record-list.yaml` | Create | E2E: patient opens Medical Records → asserts day-list empty-state, search modal, Last 5 filter, new sort options |
| `.maestro/run-all.sh` | Modify | Add new flow to the run order after `patient-login` |

No new source files. No shared component extraction.

---

## Testing Strategy

This codebase has no Jest/RTL setup for component unit tests (`package.json` `test` script is a custom data-layer runner). UI verification is local + Maestro.

Each task ends with a **local smoke check** (run the app, exercise the change) followed by a commit. The new Maestro flow is added at the end (Task 8) and run after all UI changes land. Existing 5/5 Maestro suite must remain green.

---

## Task 1: Widen sortBy type to support four options

**Files:**
- Modify: `app/patient/medical-records.tsx`

This is a tiny prep refactor so Tasks 2–4 can build on a consistent shape.

- [ ] **Step 1: Change the sortBy state type and rename existing values**

In `app/patient/medical-records.tsx`, change:

```tsx
const [sortBy, setSortBy] = useState<'date' | 'title'>('date');
```

to:

```tsx
type SortBy = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc';
const [sortBy, setSortBy] = useState<SortBy>('date-desc');
```

- [ ] **Step 2: Update the sort logic in `getFilteredAndSortedRecords()`**

Replace the existing sort block:

```tsx
const sorted = [...filtered].sort((a, b) => {
  if (sortBy === 'date') {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  } else {
    return a.title.localeCompare(b.title);
  }
});
```

with:

```tsx
const sorted = [...filtered].sort((a, b) => {
  switch (sortBy) {
    case 'date-desc':
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    case 'date-asc':
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    case 'title-asc':
      return a.title.localeCompare(b.title);
    case 'title-desc':
      return b.title.localeCompare(a.title);
  }
});
```

- [ ] **Step 3: Update the existing filter-menu sort options to use the new keys**

Find the two existing sort options in the filter menu (`onPress={() => handleSortSelect('date')}` and `'title'`) and change them to `'date-desc'` and `'title-asc'` respectively. Update the corresponding `sortBy === 'date'` / `sortBy === 'title'` checkmark conditionals to match.

Also update the `handleSortSelect` signature: `(sort: SortBy)`.

Also update the active-filter-badge condition (`sortBy !== 'date'` → `sortBy !== 'date-desc'`) and the "Clear All Filters" reset (`setSortBy('date')` → `setSortBy('date-desc')`).

- [ ] **Step 4: Smoke test**

Run: `cd /Users/ahbab.ali/PERSONAL/med-mesh && npx tsc --noEmit`
Expected: no new TS errors related to `sortBy`.

- [ ] **Step 5: Commit**

```bash
git add app/patient/medical-records.tsx
git commit -m "Widen patient sortBy type to support 4 directions"
```

---

## Task 2: Add day-grouping to patient medical-records list

**Files:**
- Modify: `app/patient/medical-records.tsx`

- [ ] **Step 1: Add `date-fns` import**

At the top of `app/patient/medical-records.tsx`:

```tsx
import { format, isToday, isYesterday } from 'date-fns';
```

- [ ] **Step 2: Add the grouping helper**

Just above the component's `return` statement, add:

```tsx
const formatDayHeader = (date: Date): string => {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEE, dd MMM yyyy');
};

const groupedRecords = filteredRecords.reduce<{ [key: string]: MedicalRecordDocument[] }>(
  (acc, record) => {
    const day = formatDayHeader(new Date(record.createdAt));
    if (!acc[day]) acc[day] = [];
    acc[day].push(record);
    return acc;
  },
  {}
);
```

Place it after `const filteredRecords = getFilteredAndSortedRecords();`.

- [ ] **Step 3: Replace `FlatList` with grouped `ScrollView`**

Find the existing `<FlatList data={filteredRecords} … />` block and replace it with:

```tsx
<ScrollView
  style={styles.recordsList}
  contentContainerStyle={styles.recordsListContent}
  showsVerticalScrollIndicator={false}
>
  {Object.keys(groupedRecords).map((day) => (
    <View key={day} style={styles.dayGroup}>
      <Text style={styles.dayHeader}>{day}</Text>
      {groupedRecords[day].map((item) => renderRecord({ item }))}
    </View>
  ))}
  {filteredRecords.length === 0 && (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateText}>No records match your filters.</Text>
    </View>
  )}
</ScrollView>
```

Add `ScrollView` to the `react-native` import if not already there.

- [ ] **Step 4: Add styles for day groups**

Append to the `StyleSheet.create({...})` block:

```tsx
dayGroup: {
  marginBottom: 16,
},
dayHeader: {
  fontSize: 13,
  fontWeight: '600',
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: 0.5,
  marginBottom: 8,
  marginLeft: 4,
},
emptyState: {
  paddingVertical: 48,
  alignItems: 'center',
},
emptyStateText: {
  color: '#94a3b8',
  fontSize: 14,
},
recordsListContent: {
  paddingBottom: 24,
},
```

If `recordsList` already exists on `styles`, leave it. If `recordsListContent` already exists, skip it.

- [ ] **Step 5: Smoke test**

Run the app, sign up as a patient, add 2+ records, open Medical Records. Expected: records appear under a "Today" header. Type check: `npx tsc --noEmit` → no new errors.

- [ ] **Step 6: Commit**

```bash
git add app/patient/medical-records.tsx
git commit -m "Group patient medical records by day"
```

---

## Task 3: Add "Last 5 Records" quick filter

**Files:**
- Modify: `app/patient/medical-records.tsx`

- [ ] **Step 1: Widen the selectedFilter type**

Change:

```tsx
const [selectedFilter, setSelectedFilter] = useState<'all' | 'synced' | 'local'>('all');
```

to:

```tsx
type SelectedFilter = 'all' | 'synced' | 'local' | 'last5';
const [selectedFilter, setSelectedFilter] = useState<SelectedFilter>('all');
```

Update `handleFilterSelect` signature to `(filter: SelectedFilter)`.

- [ ] **Step 2: Handle `last5` in `getFilteredAndSortedRecords()`**

In the existing status-filter block, replace:

```tsx
if (selectedFilter !== 'all') {
  filtered = filtered.filter(record => {
    const isSynced = record.syncStatus === 'synced';
    return selectedFilter === 'synced' ? isSynced : !isSynced;
  });
}
```

with:

```tsx
if (selectedFilter === 'synced' || selectedFilter === 'local') {
  filtered = filtered.filter(record => {
    const isSynced = record.syncStatus === 'synced';
    return selectedFilter === 'synced' ? isSynced : !isSynced;
  });
} else if (selectedFilter === 'last5') {
  filtered = [...filtered]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);
}
```

- [ ] **Step 3: Add the "QUICK FILTERS" section to the filter menu**

In the JSX, above the existing "FILTER BY STATUS" `View`, insert:

```tsx
<View style={styles.filterSection}>
  <Text style={styles.filterMenuHeader}>QUICK FILTERS</Text>
  <TouchableOpacity
    style={styles.filterOption}
    onPress={() => handleFilterSelect('last5')}
  >
    <Text style={styles.filterOptionText}>Last 5 Records</Text>
    {selectedFilter === 'last5' && <Text style={styles.checkmark}>✓</Text>}
  </TouchableOpacity>
</View>
```

- [ ] **Step 4: Smoke test**

Run the app. Add 6+ records. Open filter menu → tap "Last 5 Records". Expected: list collapses to 5 most-recent. Type check passes.

- [ ] **Step 5: Commit**

```bash
git add app/patient/medical-records.tsx
git commit -m "Add Last 5 Records quick filter to patient view"
```

---

## Task 4: Add the two new sort options

**Files:**
- Modify: `app/patient/medical-records.tsx`

- [ ] **Step 1: Add the new sort options to the SORT BY section of the filter menu**

Find the existing "SORT BY" `View` in the filter menu. Replace the two existing `TouchableOpacity` blocks with these four:

```tsx
<TouchableOpacity
  style={styles.filterOption}
  onPress={() => handleSortSelect('date-desc')}
>
  <Text style={styles.filterOptionText}>Date (Newest First)</Text>
  {sortBy === 'date-desc' && <Text style={styles.checkmark}>✓</Text>}
</TouchableOpacity>
<TouchableOpacity
  style={styles.filterOption}
  onPress={() => handleSortSelect('date-asc')}
>
  <Text style={styles.filterOptionText}>Date (Oldest First)</Text>
  {sortBy === 'date-asc' && <Text style={styles.checkmark}>✓</Text>}
</TouchableOpacity>
<TouchableOpacity
  style={styles.filterOption}
  onPress={() => handleSortSelect('title-asc')}
>
  <Text style={styles.filterOptionText}>Title (A–Z)</Text>
  {sortBy === 'title-asc' && <Text style={styles.checkmark}>✓</Text>}
</TouchableOpacity>
<TouchableOpacity
  style={styles.filterOption}
  onPress={() => handleSortSelect('title-desc')}
>
  <Text style={styles.filterOptionText}>Title (Z–A)</Text>
  {sortBy === 'title-desc' && <Text style={styles.checkmark}>✓</Text>}
</TouchableOpacity>
```

- [ ] **Step 2: Smoke test**

Run the app, open filter menu, cycle through all four sort options. Expected: list order changes correctly each time.

- [ ] **Step 3: Commit**

```bash
git add app/patient/medical-records.tsx
git commit -m "Add Date Oldest and Title Z-A sort options"
```

---

## Task 5: Upgrade the search modal to sentence-match

**Files:**
- Modify: `app/patient/medical-records.tsx`

- [ ] **Step 1: Replace the simple search state with structured results**

Add this state below the existing `searchText` state:

```tsx
type SearchMatch = { text: string; keyword: string };
type SearchResult = { recordId: string; recordTitle: string; matches: SearchMatch[] };
const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
```

- [ ] **Step 2: Add the `handleSearch` function**

Above the existing JSX `return`, add:

```tsx
const handleSearch = (text: string) => {
  setSearchText(text);

  if (text.trim().length < 2) {
    setSearchResults([]);
    return;
  }

  const searchLower = text.toLowerCase();
  const results: SearchResult[] = [];

  medicalRecords.forEach((record) => {
    const matches: SearchMatch[] = [];
    const sentences = record.content.split(/[.!?\n]+/).filter((s) => s.trim());

    sentences.forEach((sentence) => {
      if (sentence.toLowerCase().includes(searchLower)) {
        matches.push({ text: sentence.trim(), keyword: searchLower });
      }
    });

    if (matches.length > 0) {
      results.push({
        recordId: record._id,
        recordTitle: record.title,
        matches: matches.slice(0, 3),
      });
    }
  });

  setSearchResults(results);
};

const handleSearchResultClick = (recordId: string, keyword: string) => {
  setShowSearchModal(false);
  setSearchText('');
  setSearchResults([]);
  router.push(`/patient/record-detail?id=${recordId}&highlight=${encodeURIComponent(keyword)}`);
};
```

- [ ] **Step 3: Replace the search modal body**

Find the existing search-modal JSX block (`{showSearchModal && (...)}` or the `<Modal>` element). Replace it with a single Modal that uses the new structured results. If the existing pattern is a conditional `<View>`, keep that wrapper but replace the inner content with:

```tsx
<View style={styles.searchModalOverlay}>
  <View style={styles.searchModalContent}>
    <View style={styles.searchModalHeader}>
      <Text style={styles.searchModalTitle}>Search Records</Text>
      <TouchableOpacity onPress={() => { setShowSearchModal(false); setSearchText(''); setSearchResults([]); }}>
        <Text style={styles.searchModalClose}>✕</Text>
      </TouchableOpacity>
    </View>
    <TextInput
      style={styles.searchInput}
      placeholder="Type to search in records..."
      value={searchText}
      onChangeText={handleSearch}
      autoFocus
    />
    <ScrollView style={styles.searchResultsContainer} showsVerticalScrollIndicator={false}>
      {searchText.trim().length < 2 ? (
        <Text style={styles.searchHint}>Type at least 2 characters to search.</Text>
      ) : searchResults.length === 0 ? (
        <Text style={styles.searchHint}>No matches.</Text>
      ) : (
        searchResults.map((result) => (
          <View key={result.recordId} style={styles.searchResultGroup}>
            <Text style={styles.searchResultTitle}>{result.recordTitle}</Text>
            {result.matches.map((match, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.searchResultMatch}
                onPress={() => handleSearchResultClick(result.recordId, match.keyword)}
              >
                <Text style={styles.searchResultMatchText} numberOfLines={2}>
                  {match.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ))
      )}
    </ScrollView>
  </View>
</View>
```

Add `TextInput` to the `react-native` import if not already there.

- [ ] **Step 4: Add the search-modal styles**

Append to `StyleSheet.create`:

```tsx
searchModalOverlay: {
  position: 'absolute',
  top: 0, left: 0, right: 0, bottom: 0,
  backgroundColor: 'rgba(0,0,0,0.4)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 16,
  zIndex: 100,
},
searchModalContent: {
  backgroundColor: '#fff',
  borderRadius: 12,
  padding: 16,
  width: '100%',
  maxHeight: '80%',
},
searchModalHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 12,
},
searchModalTitle: {
  fontSize: 18,
  fontWeight: '600',
  color: '#0f172a',
},
searchModalClose: {
  fontSize: 20,
  color: '#64748b',
  paddingHorizontal: 8,
},
searchInput: {
  borderWidth: 1,
  borderColor: '#e2e8f0',
  borderRadius: 8,
  padding: 12,
  fontSize: 15,
  marginBottom: 12,
},
searchResultsContainer: {
  maxHeight: 400,
},
searchHint: {
  color: '#94a3b8',
  fontSize: 14,
  textAlign: 'center',
  paddingVertical: 16,
},
searchResultGroup: {
  marginBottom: 12,
},
searchResultTitle: {
  fontSize: 13,
  fontWeight: '600',
  color: '#0f172a',
  marginBottom: 6,
},
searchResultMatch: {
  backgroundColor: '#f1f5f9',
  borderRadius: 6,
  padding: 10,
  marginBottom: 4,
},
searchResultMatchText: {
  fontSize: 13,
  color: '#334155',
},
```

If any of these style keys already exist on `styles`, leave the existing definitions alone.

- [ ] **Step 5: Smoke test**

Run the app, add 2+ records each containing the word `pressure`. Open search, type `pr`. Expected: results grouped per record with up to 3 matching sentences each. Tapping a result navigates to `/patient/record-detail?id=…&highlight=pr`.

- [ ] **Step 6: Commit**

```bash
git add app/patient/medical-records.tsx
git commit -m "Sentence-match search modal on patient medical records"
```

---

## Task 6: Migrate patient/record-detail from mock data to PouchDB

**Files:**
- Modify: `app/patient/record-detail.tsx`

- [ ] **Step 1: Replace the imports and component body up to the `return`**

Replace lines 1–172 (everything from `import { useLocalSearchParams… }` down to but not including the `return (`) with:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PouchMedicalRecordRepository } from '../../src/database/repositories';
import { MedicalRecordDocument } from '../../src/database/types/pouchdb';

export default function RecordDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const recordId = params.id as string | undefined;

  const [record, setRecord] = useState<MedicalRecordDocument | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!recordId) {
        setLoading(false);
        return;
      }
      try {
        const repo = new PouchMedicalRecordRepository();
        const r = await repo.getRecord(recordId);
        if (!cancelled) setRecord(r);
      } catch (e) {
        console.error('Failed to load record', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [recordId]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  if (!record) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.notFoundText}>Record not found.</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isSynced = record.syncStatus === 'synced';
```

- [ ] **Step 2: Replace the `return` JSX body**

Find the `return (` line and replace the JSX block (the `View` with `recordTitle`, `recordDate`, `plaintextDocument`, etc.) with one that uses the real `record` state. Keep the existing header/back-button structure. The content section should look like:

```tsx
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.recordTitle}>{record.title}</Text>
        <Text style={styles.recordDate}>
          {new Date(record.createdAt).toLocaleDateString()} at{' '}
          {new Date(record.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
        <View style={[styles.syncBadge, isSynced ? styles.syncedBadge : styles.localBadge]}>
          <Text style={[styles.syncBadgeText, isSynced ? styles.syncedText : styles.localText]}>
            {isSynced ? '✓✓ Synced' : '✓ Stored Locally'}
          </Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.documentContainer}>
          <Text style={styles.plaintextDocument}>{record.content}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
```

- [ ] **Step 3: Add new style keys at the end of `StyleSheet.create`**

Append (skip any that already exist):

```tsx
center: { alignItems: 'center', justifyContent: 'center' },
notFoundText: { color: '#64748b', fontSize: 14, marginBottom: 12 },
```

- [ ] **Step 4: Smoke test**

Add a record as a patient, tap it from the list. Expected: title, date, sync badge, and full content load from DB (not mock blood-test text). Run `npx tsc --noEmit` → no new errors.

- [ ] **Step 5: Commit**

```bash
git add app/patient/record-detail.tsx
git commit -m "Load patient record-detail from PouchDB"
```

---

## Task 7: Add HighlightedText and read `?highlight=` in patient/record-detail

**Files:**
- Modify: `app/patient/record-detail.tsx`

- [ ] **Step 1: Add a `useRef` import and the `highlightKeyword` state**

In the existing imports, change:

```tsx
import React, { useEffect, useState } from 'react';
```

to:

```tsx
import React, { useEffect, useRef, useState } from 'react';
```

Inside the component, just after `const recordId = params.id …`, add:

```tsx
const highlightKeyword = (params.highlight as string) || '';
const scrollViewRef = useRef<ScrollView>(null);
const [hasScrolled, setHasScrolled] = useState(false);
```

- [ ] **Step 2: Wire the `ScrollView` ref and switch on `highlightKeyword`**

In the `return` JSX, change the content `ScrollView` line from:

```tsx
<ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
  <View style={styles.documentContainer}>
    <Text style={styles.plaintextDocument}>{record.content}</Text>
  </View>
</ScrollView>
```

to:

```tsx
<ScrollView ref={scrollViewRef} style={styles.content} showsVerticalScrollIndicator={false}>
  <View style={styles.documentContainer}>
    {highlightKeyword ? (
      <HighlightedText
        text={record.content}
        keyword={highlightKeyword}
        scrollViewRef={scrollViewRef}
        hasScrolled={hasScrolled}
        setHasScrolled={setHasScrolled}
      />
    ) : (
      <Text style={styles.plaintextDocument}>{record.content}</Text>
    )}
  </View>
</ScrollView>
```

- [ ] **Step 3: Add the `HighlightedText` component below the default export**

After the closing `}` of `RecordDetailScreen` (and before the `const styles = StyleSheet.create(`), add:

```tsx
const HighlightedText = ({
  text,
  keyword,
  scrollViewRef,
  hasScrolled,
  setHasScrolled,
}: {
  text: string;
  keyword: string;
  scrollViewRef: React.RefObject<ScrollView>;
  hasScrolled: boolean;
  setHasScrolled: (value: boolean) => void;
}) => {
  const parts = text.split(new RegExp(`(${keyword})`, 'gi'));
  let isFirstHighlight = true;

  const handleFirstHighlightLayout = (event: any) => {
    if (!hasScrolled && scrollViewRef.current) {
      const { y } = event.nativeEvent.layout;
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 100), animated: true });
        setHasScrolled(true);
      }, 100);
    }
  };

  return (
    <Text style={styles.plaintextDocument}>
      {parts.map((part, index) => {
        if (part.toLowerCase() === keyword.toLowerCase()) {
          const shouldMeasure = isFirstHighlight;
          isFirstHighlight = false;
          return (
            <Text
              key={index}
              style={styles.highlightedText}
              onLayout={shouldMeasure ? handleFirstHighlightLayout : undefined}
            >
              {part}
            </Text>
          );
        }
        return <Text key={index}>{part}</Text>;
      })}
    </Text>
  );
};
```

- [ ] **Step 4: Add the `highlightedText` style**

Append to `StyleSheet.create`:

```tsx
highlightedText: {
  backgroundColor: '#fef08a',
  color: '#854d0e',
  fontWeight: 'bold',
},
```

- [ ] **Step 5: Smoke test**

Add a record containing the word "pressure" multiple times. Open Medical Records → Search → type "pressure" → tap a result. Expected: navigates to detail, the word `pressure` is rendered yellow + bold each time it appears, and the view auto-scrolls to the first occurrence.

- [ ] **Step 6: Commit**

```bash
git add app/patient/record-detail.tsx
git commit -m "Add keyword highlight + auto-scroll to patient record-detail"
```

---

## Task 8: Maestro E2E flow for patient record list & search modal

**Files:**
- Create: `.maestro/patient-record-list.yaml`
- Modify: `.maestro/run-all.sh`

**Note on scope:** The patient side has no "Add Record" button (only doctors create records via `app/doctor/patient-details.tsx`). Seeding a record for the just-logged-in patient would require either chaining doctor + patient flows across a `reset_app` boundary (records would be lost) or adding a patient-side add-record UI (out of scope for this spec). This flow therefore validates the **presence and behaviour of the new UI** (empty-state day list, search modal, Last 5 filter option) but does not exercise the highlight path end-to-end. Highlight is covered by the manual checklist below.

- [ ] **Step 1: Create the Maestro flow**

Write `.maestro/patient-record-list.yaml`:

```yaml
appId: com.thamidmiah05.medmesh
---
# Patient Record List & Search UI
# Assumes patient-login has just run and we're on the patient dashboard.

- assertVisible: "View Medical Records"
- tapOn: "View Medical Records"
- waitForAnimationToEnd

# New empty-state copy from Task 2.
- assertVisible: "No records match your filters."
- takeScreenshot: .maestro/screenshots/patient-records-empty-grouped

# Open search modal (Task 5).
- tapOn: "Search"
- waitForAnimationToEnd
- assertVisible: "Search Records"
- assertVisible: "Type to search in records..."

# Sub-2-char hint state.
- tapOn: "Type to search in records..."
- inputText: "a"
- assertVisible: "Type at least 2 characters to search."

# 2+ chars with no data → "No matches."
- inputText: "bc"
- assertVisible: "No matches."
- hideKeyboard

# Close search.
- tapOn: "✕"
- waitForAnimationToEnd

# Open filter menu and verify the new Last 5 Records option exists (Task 3).
- tapOn: "Filter"
- waitForAnimationToEnd
- assertVisible: "QUICK FILTERS"
- assertVisible: "Last 5 Records"

# Verify the two new sort options exist (Task 4).
- assertVisible: "Date (Oldest First)"
- assertVisible: "Title (Z–A)"

- takeScreenshot: .maestro/screenshots/patient-records-filter-menu
```

- [ ] **Step 2: Add the flow to `.maestro/run-all.sh`**

Open `.maestro/run-all.sh`. Find the line that runs `patient-login.yaml`. Add the new flow immediately after it, following the existing entry's style. For example, if entries look like `run_test patient-login.yaml`, add `run_test patient-record-list.yaml` on the next line. If they look like `maestro test .maestro/patient-login.yaml`, add `maestro test .maestro/patient-record-list.yaml`.

If `run-all.sh` aggregates pass/fail counts, the new entry must be included in the same counter (follow the pattern of the existing entries).

- [ ] **Step 3: Run the full suite locally**

```bash
cd /Users/ahbab.ali/PERSONAL/med-mesh
bash .maestro/run-all.sh
```

Expected: 6/6 passed (existing 5 plus the new flow), no regressions.

If the new flow fails on a selector, inspect the screenshot it captured, read the exact placeholder/button text in the live app, and adjust the matching `assertVisible` / `tapOn` in the YAML.

- [ ] **Step 4: Commit**

```bash
git add .maestro/patient-record-list.yaml .maestro/run-all.sh
git commit -m "Maestro: patient record list & search modal UI"
```

- [ ] **Step 5: Manual verification of the highlight path (not Maestro-covered)**

Run the app locally as a patient. Use the doctor flow (doctor login → Search Patients → tap the patient → Add Record) to seed one record whose `content` contains the word `pressure` at least twice. Switch back to the patient (patient-login). Then:

1. Open Medical Records — the seeded record appears under `Today`.
2. Tap Search, type `pressure`. Expected: result group with the record's title and matching sentences.
3. Tap a matching sentence. Expected: record-detail opens; every `pressure` in the content is yellow + bold; the view auto-scrolls to the first match.

Document any defects as follow-up issues; do not roll back the merged tasks.

---

## Task 9: Dispatch CI Maestro run and verify green

**Files:** none (CI dispatch)

- [ ] **Step 1: Push and dispatch**

```bash
git push
gh workflow run "Maestro E2E" --ref develop
```

- [ ] **Step 2: Watch the run**

```bash
gh run list --workflow "Maestro E2E" --limit 1 --json databaseId,status
```

Get the run ID, then monitor it (e.g. via `gh run watch <id>` or the workflow UI).

- [ ] **Step 3: If it fails, diagnose and fix**

Download the failure artifacts:

```bash
gh run download <run-id> --dir /tmp/maestro-debug
```

Look at the latest `~/.maestro/tests/2026-05-…/screenshot-❌-*.png` to see the failing state. Common adjustments:
- Selector text doesn't match — open the screenshot to read the exact placeholder/button text and update the `tapOn` line.
- Element off-screen — add `scrollUntilVisible` before the `tapOn`.

Re-commit, re-dispatch.

- [ ] **Step 4: Confirm green**

Expected: workflow conclusion `success`. No further action.

---

## Self-Review Checklist

Before handing off:

- [ ] All 9 tasks reference exact files, with code blocks for every code change.
- [ ] Sort/filter type names are consistent across tasks (`date-desc/date-asc/title-asc/title-desc`, `'all'|'synced'|'local'|'last5'`).
- [ ] Method name on the repo is `getRecord(id)` everywhere (matches `src/database/repositories/PouchMedicalRecordRepository.ts:40`).
- [ ] No placeholders ("TBD", "TODO", "similar to above") — every step is concrete.
- [ ] Doctor view (`app/doctor/*`) untouched — Maestro 5/5 baseline preserved.
- [ ] New Maestro flow wired into `run-all.sh` and accounted for in the CI workflow (no path filter changes needed; CI dispatch works as-is).

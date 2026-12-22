# Dedupe notes — doctor vs patient flows

Task 4 merged the copy-pasted doctor/patient screens into shared components.
Route files under `app/doctor/` and `app/patient/` are now thin wrappers.

## Duplicate pairs

| Doctor file | Patient file | Differences found | Shared component |
| --- | --- | --- | --- |
| `app/doctor/add-patient.tsx` | `app/patient/add-patient.tsx` | Doctor: DOB/phone/last name/gender optional, only creates a `PatientDocument`, save → `/doctor/dashboard`, action buttons inside `ScrollView`. Patient: all fields required, access-control guard, also creates the device `UserDocument`, save → `/patient/create-password`, buttons outside `ScrollView`. | `src/screens/shared/AddPatientScreen.tsx` (role prop) |
| `app/doctor/create-password.tsx` | `app/patient/create-password.tsx` | Only role checks, `signUp` role, redirect target (`/doctor/verification` vs `/patient/success`) and subtitle text. | `src/screens/shared/CreatePasswordScreen.tsx` (role prop) |
| `app/doctor/record-detail.tsx` | `app/patient/record-detail.tsx` | Doctor supported keyword highlight + auto-scroll; patient rendered plain text. Doctor version is the superset. | `src/screens/shared/RecordDetailScreen.tsx` (role prop) |
| `app/doctor/success.tsx` | `app/patient/success.tsx` | Different title/subtitle text and small colour/spacing drift in the success card and secondary button. | `src/screens/shared/SuccessScreen.tsx` (role prop) |

## Role screens kept separate (not duplicates)

These are role-specific screens, not copy-pasted bodies, so they were not
merged:

- `app/doctor/dashboard.tsx` vs `app/patient/index.tsx` — different menu items,
  data loading and layouts.
- `app/doctor/view-profile.tsx` vs `app/patient/profile-settings.tsx` —
  doctor profile has professional fields; patient settings is personal only.
- `app/doctor/add-profile.tsx`, `app/doctor/patient-details.tsx`,
  `app/doctor/search-patient.tsx`, `app/doctor/verification.tsx`,
  `app/patient/medical-records.tsx`, `app/patient/add-medical-record.tsx` —
  only exist in one flow.

## Divergences resolved (kept the more correct behaviour)

- Name validation: one `validateName` for first/last, Unicode letters,
  spaces, hyphens and apostrophes. Last name is required in both flows.
- Dates: one `parseDateOfBirth`/`formatDate` from `src/utils/dates.ts`.
  DOB, gender and phone are required in both flows.
- Patient flow still creates the device user + password; doctor flow still
  registers a patient only. This difference is intentional and driven by the
  `role` prop.
- Action buttons are outside the `ScrollView` in both flows (patient layout),
  so taps always register.
- `create-password` now uses the shared `validatePassword` (min 8 chars, at
  least one letter and one number) from `src/utils/validation.ts`.

## Root-cause fixes (shared code, applied once)

- **Date of birth**: `src/utils/dates.ts` is the only place that parses DOB
  strings. It splits the numeric parts with `Number()` and builds a local
  `Date` (never `new Date(string)` / `Date.parse`), so Hermes/Android and the
  web agree and no timezone shift occurs. `DatePickerModal`, `add-profile`,
  `add-patient`, `view-profile`, `profile-settings`, `patient/index` and
  `medical-records` all use it.
- **Names**: one `validateName` in `src/utils/validation.ts` accepts Unicode
  letters (including Arabic), spaces, hyphens and apostrophes. The exact error
  message is "Name can only contain letters, spaces, hyphens and apostrophes."
  The old rule allowed periods and was not reliably accepting Arabic; this
  single Unicode-aware rule replaces it, so the same check runs for doctor and
  patient registration.
- **Direct database access**: `app/doctor/add-profile.tsx` no longer calls
  `DatabaseService.getInstance()` directly; it uses `useDatabase()` like the
  other screens, so there is a single storage backend entry point.
- **DOB storage**: both flows persist DOB as an ISO `YYYY-MM-DD` string on the
  `UserDocument` (and as a `Date` on the `PatientDocument`), so it is shown
  identically after reload.


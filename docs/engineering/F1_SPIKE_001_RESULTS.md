# F1-SPIKE-001 results (first build)

Run on 26 December 2026 against the first build. These are engineering results only: they qualify no
clinical or public release. The check numbers are from the F1-SPIKE-001 plan.

**Environment:** Linux x86_64, 4 CPUs, 15 GB RAM. Node 24.24.0, pnpm 10.28.0, PostgreSQL 16.16,
PostGIS 3.4.2, pg_trgm 1.6, PgBouncer 1.22.0. No Android SDK, emulator or device.

| Check | Result | What happened |
| --- | --- | --- |
| F1-01 host inventory | Done, with gaps | Android SDK, NDK, emulator and device are missing |
| F1-02 Node and pnpm | Passed | Node must be 24.9 or newer for NestJS 12 tests |
| F1-03 strict peers | Passed | React 19.3.1 on web, 19.3.0 on mobile |
| F1-04 web | Partly | Build, start and HTTP tests pass; the API refuses GET search and sends `no-store`. The browser test could not run here; see the CI run |
| F1-05 Android boot | Not run | Only the JavaScript bundle was built. `expo-doctor` passed 18 of 20; the other two need network access that was blocked |
| F1-06 secure storage | Not run | Needs a device |
| F1-07 NestJS | Passed | Type check, build, boot, Jest, OpenAPI and Zod rejection |
| F1-08 PostGIS and pg_trgm | Partly | Distance and name matches are correct in tests; query plans were not inspected |
| F1-09 migrations | Partly | Applied to two fresh databases, rerun reports nothing pending. A failing migration was not rehearsed |
| F1-10 Drizzle | Not run | Plain SQL is used and the ORM is deferred |
| F1-11 isolation | Passed | D1 to D7 pass directly and through PgBouncer in transaction mode with two connections |
| F1-12 clinical harness | Not run | Symptom assessment is off |
| F1-13 clean reinstall | Passed | Fresh clone, frozen install, lint, type check, tests and build |
| F1-14 CI rehearsal | Partly | A workflow is added. A deliberately failing fixture was not exercised |

## Tuple tried

TypeScript 6.0 (7.0 breaks the Jest and lint tooling), NestJS 12, Next.js 16.5.3, Expo SDK 58 with
React Native 0.88.2, Zod 4. The mobile app pins `@react-native/metro-config` 0.88.2 and
`react-dom` 19.3.0 to satisfy Expo 58's peers.

## Advisories

`pnpm audit --prod` reports no high or critical findings and six moderate ones, all pulled in by
Expo's tooling. No code security scan has been run.

## Requirements

| Requirement | State |
| --- | --- |
| P04, P05 doctor and hospital search | Built, web and Android, on sample data |
| P06 guest access | Built |
| P07 saved history | Partly: consent, export and delete exist; nothing is recorded while assessment is off |
| P08 provider accounts | Built |
| P09 independent verification | Built |
| P10 English and Hindi | Built; the Hindi needs a fluent reviewer |
| P14 delegated access | Built |
| P15 listing correction | Built |
| P16 government filter | Built |
| P17 no paid ranking | Built |
| P02 condition pages | Partly: import, drafts and pages exist; no page is approved or in Hindi |
| P18 privacy and erasure | Partly: erasure and replay exist; hosting and data location are undecided and no restore drill was run |
| P03 safety precedence | Partly: the 112 line is on every screen; no warning-sign screening |
| P01, P11, P12, P13 | Blocked until a clinician approves rules. No symptom assessment, cohort binding, newborn stop or children's pathway |

## Known limits

- The API's database role can call the sign-in lookup functions, so the API is trusted.

## Open before real data

Found in the review of this build and not fixed yet:

- Email addresses are not verified, so someone can sign up with another person's address and receive
  access that was meant for them.
- Reviewers have no second sign-in step, which DO-SECURITY requires for administrators.
- There is no password change or reset, no "sign out everywhere" and no operator tool to disable an
  account.
- A reviewer can approve a request that has no proof document.
- Proof documents sit in the database with no encryption of their own, scan or retention limit.
- Erasing a doctor account hides its listing. It does not delete the listing's details.
- The website shows no 112 line when the visitor is offline. The Android app does.
- Name search compares every listing, so it needs an index-backed plan before a national import.
- Browsers without `Sec-Fetch-Site` (Safari before 16.4) cannot send the website's forms.
- Sign-up and delegation responses can show whether an email address already has an account.
- Location search works in the API; neither client sends a location yet.
- The hospital import drops mobile numbers and keeps records unverified.
- The Android app's address defaults to the emulator's host; release builds require HTTPS.

---
document_id: DO-STATUS
version: 0.3.1
status: review-required
---

# Baseline status

As of 26 December 2026, checked against `main` at `f4d4290`. Update this page when `main` changes.
Each track is recorded independently, and progress in one approves nothing in another.

| Track                  | State                                                                                                                                                                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner decisions        | Given for the recorded [owner decisions](OWNER_DECISIONS.md) only.                                                                                                                                                         |
| Design                 | Proposed.                                                                                                                                                                                                                  |
| Documentation          | v0.3.1, awaiting independent and owner review.                                                                                                                                                                             |
| Implementation         | A first build is merged: website, Android app, API and database schema (PR #2), then email verification and reviewer two-step sign-in (PR #3). Sample data only.                                                           |
| Runtime validation     | Automated checks pass on `main`. [Compatibility results](engineering/F1_SPIKE_001_RESULTS.md) are partial. Nothing has run on an Android device or emulator, and no real email, authenticator app or phone has been tried. |
| Security               | No code security scan or independent review is recorded.                                                                                                                                                                   |
| Clinical approval      | Pending. Symptom assessment is off.                                                                                                                                                                                        |
| Legal review           | Pending.                                                                                                                                                                                                                   |
| Deployment and release | Nothing is deployed. Release is blocked.                                                                                                                                                                                   |

## The build against these documents

- The website and Android screens show a 112 line. The website does not show it offline, which
  [UX](UX.md) asks for.
- `POST /v1/symptoms/search` reads no input and returns 503 `CLINICAL_ENGINE_INACTIVE` with the 112
  line.
- The newborn stop, cohorts, warning-sign screening and release controls are not built.
- No mail provider is set up.

See [readiness](ENGINEERING_READINESS.md) for each scope. The results file lists what is open before
real data.

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

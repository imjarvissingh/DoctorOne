---
document_id: DO-ENGINEERING-READINESS
version: 0.3.1
status: review-required
---

# Readiness by scope

As of 26 December 2026. See [status](STATUS.md).

| Scope                     | Current state and next gate                                                                                                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation approval    | Pending independent and owner PR review.                                                                                                                                                                                                  |
| F1 experiment             | Partly run. Android boot, secure storage, Drizzle and the clinical harness were not run; the host inventory, web, PostGIS, migration and CI checks have gaps. Evidence awaits review. See [results](engineering/F1_SPIKE_001_RESULTS.md). |
| Local foundation          | Merged to `main`. Not all F1 acceptance checks are met, and no separate foundation decision is recorded here.                                                                                                                             |
| Synthetic directory       | Built on sample data: search, profiles, reports, accounts, listing claims and review. Independent of clinical approval.                                                                                                                   |
| Private synthetic harness | Not built. Symptom assessment is off.                                                                                                                                                                                                     |
| Real providers            | Blocked on rights, verification permissions and qualification. A hospital importer exists; imported records stay unverified and hidden by default.                                                                                        |
| Public deployment         | Nothing is deployed. Blocked on security, legal, operational, budget and release gates, and the open items in the results file.                                                                                                           |
| Public clinical release   | Disabled. All C and R evidence pending.                                                                                                                                                                                                   |

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

---
document_id: DO-TESTING
version: 0.3.1
status: review-required
---

# Verification plan

No tests executed. Use synthetic fixtures only for engineering. Record commit, environment, exact command, exit, redacted artifact, reviewer, omissions and disposition per test.

| Case | Required isolation result                                                                |
| ---- | ---------------------------------------------------------------------------------------- |
| D1   | Cross-user history reads return no rows.                                                 |
| D2   | Foreign inserts and ownership transfers denied.                                          |
| D3   | Reuse same transaction-pooled backend after commit and rollback without context leakage. |
| D4   | Anonymous, malformed and absent actor context reveal nothing.                            |
| D5   | Only scoped delegation works. Expiry and concurrent revocation deny further access.      |
| D6   | Non-reviewers and revoked reviewers receive 403 including replay and redemption.         |
| D7   | Runtime role cannot assume owner, change policies or access privileged secrets.          |

For all trace rows run positive and negative cases. Inject synthetic URL and log sentinels across browser history, proxy, cache, analytics and crash output. Check deterministic pagination under mutations and payment invariance. Verify Android device behavior, locale parity and accessible navigation.

Privately test artificial intervals at both edges, gaps, overlaps, unknowns, terminal immutability and directory failure. Reject missing approvals, duplicate signers, wrong engine, locale or cohort, tampering, invalid time, stale state, revocation, emergency stop and synthetic publication. Clinical benchmarks require independent approved cases and criteria.

Ages 0, 27 and 28 days take the newborn stop; day 29 does not.

Proposed CI uses least-privilege pinned actions. PR checks cover frozen install, formatting, lint, types, unit, integration, builds, secret and dependency checks. Schedule deeper SAST and supply-chain scans, run Android native checks on affected changes and require release SBOM, restore and rollback evidence. Assign one scanner per responsibility. Escalate unresolved high or critical findings.

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

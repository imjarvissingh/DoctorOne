---
document_id: DO-OWNER-DECISIONS
version: 0.3.1
status: review-required
---

# Owner decisions

Source is the project owner through ChatGPT for DOC-FINAL-001. Owner approved each disposition, including the decision to defer where indicated. No signed attestation or professional certification is implied.

| ID      | Approved disposition                                                                                               | Affected documents        | Verification                  |
| ------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------- | ----------------------------- |
| OWN-001 | Retain `supabase/migrations/` as the single authoritative SQL migration history.                                   | ADR, DATA, F1             | Checked against owner message |
| OWN-002 | Select a supported Expo SDK and compatible dependencies through F1 validation. No unconditional SDK 58 commitment. | ADR, TRD, F1              | Checked against owner message |
| OWN-003 | Retain a vendor-neutral architecture. Defer production hosting and storage vendor selection.                       | OPERATIONS, TRD           | Checked against owner message |
| OWN-004 | Defer exact provider verification expiration and moderation thresholds until directory qualification.              | DATA, RISK_REGISTER       | Checked against owner message |
| OWN-005 | Defer clinical manifest expiration policy to qualified clinical governance and subsequent owner authorization.     | SAFETY, RELEASE_CHECKLIST | Checked against owner message |
| OWN-006 | Approve hybrid provider acquisition using authorized datasets and manual verification.                             | DATA, ROADMAP             | Checked against owner message |
| OWN-007 | Authorize no expenditure at the current engineering stage. Evaluate operational costs before production.           | OPERATIONS, STATUS        | Checked against owner message |
| OWN-008 | Inspect actual developer hardware and available Android test environments during F1.                               | F1, STATUS                | Checked against owner message |

No specific SDK, provider expiry, report count, manifest lifetime, hardware, vendor, provisioning, license or redistribution permission follows from these decisions. F1 denotes F1-SPIKE-001.

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

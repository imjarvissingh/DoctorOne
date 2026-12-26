---
document_id: DO-AUDIT
version: 0.3.1
status: review-required
---

# Audit disposition

Documentation dispositions only. All verification below remains pending. IDs and severity follow the Gemini remediation matrix for the Codex and Grok handoffs. See RELEASE_CHECKLIST for impact.

| Finding       | Severity | Root issue                     | Corrected document               | Decision link       | Pending evidence             | Gate |
| ------------- | -------- | ------------------------------ | -------------------------------- | ------------------- | ---------------------------- | ---- |
| CODEX-AUD-001 | P0       | Competing cohort rules         | SAFETY                           | ADR-012             | Specialist reference cases   | C    |
| CODEX-AUD-002 | P0       | Mutable approval status        | clinical-safety/RELEASE_CONTROLS | OWN-005             | Verifier and halt drills     | C    |
| CODEX-AUD-003 | P1       | Unsupported mobile tuple       | TRD                              | OWN-002 and OWN-008 | Native build                 | F    |
| CODEX-AUD-004 | P1       | Patch and peer drift           | TRD                              | ADR-005             | Advisory and boot checks     | F    |
| CODEX-AUD-005 | P1       | Pooled context leakage         | SECURITY                         | ADR-004             | D1–D7                        | F    |
| CODEX-AUD-006 | P1       | Sensitive URLs                 | API                              | ADR-008             | Sentinel scan                | S    |
| CODEX-AUD-007 | P1       | Stale authority                | SECURITY                         | ADR-007             | D5 and D6                    | S    |
| CODEX-AUD-008 | P2       | Storage size assumption        | SECURITY                         | ADR-006             | Native failure tests         | F    |
| CODEX-AUD-009 | P2       | Compiler assumptions           | TRD                              | ADR-002             | Compiled DI and schema       | F    |
| CODEX-AUD-010 | P1       | Competing histories            | DATA                             | OWN-001             | Replay                       | F    |
| CODEX-AUD-011 | P1       | Vendor and restore assumptions | OPERATIONS                       | OWN-003             | Recovery drill               | R    |
| CODEX-AUD-012 | P1       | Grouped evidence               | TRACEABILITY                     | ADR-001             | Per-row evidence review      | R    |
| CODEX-AUD-013 | P2       | Overlapping CI jobs            | TESTING                          | ADR-002             | Workflow review              | F    |
| CODEX-AUD-014 | P2       | Unqualified ranking inputs     | DATA                             | OWN-004             | Eligibility and cursor tests | D    |
| GROK-AUD-001  | P1       | Missed urgency                 | SAFETY                           | ADR-012             | Clinical benchmark           | C    |
| GROK-AUD-002  | P1       | Adult rule transfer            | SAFETY                           | ADR-012             | Pediatric review             | C    |
| GROK-AUD-003  | P2       | Terminology restrictions       | RISK_REGISTER                    | ADR-010             | Rights clearance             | C    |
| GROK-AUD-004  | P2       | Bulk access assumption         | DATA                             | OWN-006             | Source permissions           | D    |
| GROK-AUD-005  | P1       | Missing official clauses       | RISK_REGISTER                    | ADR-011             | NMC primary text             | R    |
| GROK-AUD-006  | P1       | Child data exceptions          | SECURITY                         | ADR-008             | DPDP counsel review          | R    |
| GROK-AUD-007  | P2       | Incomplete cost model          | OPERATIONS                       | OWN-007             | Full budget review           | R    |

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

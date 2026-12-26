---
document_id: DO-ADR
version: 0.3.1
status: review-required
---

# Decision register

Use v0.3.0 numbering. These dispositions supersede conflicting research proposals. Architecture remains proposed unless covered by owner direction.

| ID      | Disposition and rationale                                                                                                                                   |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-001 | pnpm monorepo shares contracts while isolating web and mobile peers. Validate in F1.                                                                        |
| ADR-002 | NestJS conventional TypeScript compiler and Jest preserve the reference toolchain. Benchmark alternatives only with evidence.                               |
| ADR-003 | PostgreSQL with spatial and similarity extensions avoids separate search infrastructure. Vendor deferred under OWN-003.                                     |
| ADR-004 | OWN-001 selects one reviewed SQL history and executor to avoid drift. DATA defines ownership.                                                               |
| ADR-005 | Node-hosted Next.js reference avoids platform adapters. Verify patched web peers separately.                                                                |
| ADR-006 | OWN-002 and OWN-008 require supported Expo peers and observed Android tests before selection.                                                               |
| ADR-007 | Private storage requires revocable access. Vendor deferred under OWN-003.                                                                                   |
| ADR-008 | Body-only sensitive searches reduce URL disclosure. Enforce at every hop.                                                                                   |
| ADR-009 | Modular NestJS keeps API compute portable. Hosting deferred under OWN-003 and OWN-007.                                                                      |
| ADR-010 | Hold terminology use until rights and clinical review clear.                                                                                                |
| ADR-011 | Payment-independent ranking protects discovery. OWN-004 and OWN-006 govern qualification.                                                                   |
| ADR-012 | Retire all fixed cohort predicates except the proposed newborn stop in SAFETY. SAFETY governs precedence and separate live controls. OWN-005 defers expiry. |

For changes record context, alternatives, tradeoffs, owner, date, status, evidence, superseded revision and rollback in a reviewed PR.

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

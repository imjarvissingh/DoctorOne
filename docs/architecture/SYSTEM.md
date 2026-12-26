---
document_id: DO-SYSTEM
version: 0.3.1
status: review-required
---

# Proposed system boundaries

All modules, endpoints and entities are logical proposals. Clients call the REST boundary with validated contracts. The API authenticates private requests, authorizes actions and owns transactions. Clients never hold privileged database credentials.

~~~mermaid
flowchart TD
  Clients --> API
  API --> Directory
  API --> Identity
  API --> Verification
  API --> Gate[Current release checks]
  Gate --> Safety[Approved safety evaluation]
  Safety --> Terminal[Sealed terminal outcome]
  Safety -->|Explicit clearance| Matching
  Directory --> DB[(PostgreSQL)]
  Verification --> DB
  Identity --> DB
  Gate --> Bundle[Immutable authorized snapshot]
~~~

The pure deterministic TypeScript engine consumes a verified snapshot and normalized inputs without I/O. The orchestrator enforces [SAFETY](../SAFETY.md) and rechecks disclosure authority. Matching traverses only reviewed relational edges. Directory search is a separate request. No directory or commercial dependency enters the clinical pipeline.

> [Clinical restrictions](../SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

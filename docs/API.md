---
document_id: DO-API
version: 0.3.1
status: review-required
---

# Proposed REST contracts

Under `/v1`, review OpenAPI before implementation. Validate Zod schemas, bound pagination, rate-limit requests, require idempotent writes and return sanitized code, message and request ID. Reject GET on sensitive searches with 405. Apply SECURITY across proxies and clients.

| Operation                                                                                          | Access and behavior                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST /providers/search                                                                             | Guest body with city, language, specialty, facility type, treatment, government filter, consented bounded location and cursor. Return eligible sites only.                                                              |
| GET /providers/:providerId                                                                         | Guest verified profile with active services, freshness and availability uncertainty.                                                                                                                                    |
| POST /listing-reports                                                                              | Rate-limited guest report with listing ID and reason for moderation.                                                                                                                                                    |
| POST /provider-claims and PATCH /provider-profiles/:id                                             | Authenticated claim and scoped edits pending independent review.                                                                                                                                                        |
| POST /admin/verifications/:id/decision and POST /admin/verifications/:id/documents/:docId/download | Separate live reviewer permission, audit each decision and access.                                                                                                                                                      |
| POST /history/consent and GET /history/sessions                                                    | Explicit opt-in or withdrawal and scoped reads only.                                                                                                                                                                    |
| POST or DELETE /delegations                                                                        | Authorized subject or verified representative grants or revokes scoped access.                                                                                                                                          |
| POST /symptoms/search                                                                              | Disabled. If mounted return 503 CLINICAL_ENGINE_INACTIVE without fixtures. Future body would carry locale, age context, caregiver authority and confirmed symptoms with unknowns. Show the 112 line with this response. |
| GET /conditions/:slug                                                                              | Withhold until licensed and clinically reviewed per locale.                                                                                                                                                             |
| POST /admin/clinical/emergency-stop                                                                | Proposed restricted audited halt independent of manifest signing.                                                                                                                                                       |

Order organic results by relevance, distance bucket when available, verification recency, provider then site ID. Bind keyset cursor to filters and snapshot. Invalidate on incompatible changes and recheck eligibility before returning items. No paid inputs.

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

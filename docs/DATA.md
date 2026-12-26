---
document_id: DO-DATA
version: 0.3.1
status: review-required
---

# Logical model and provenance

OWN-001 establishes `supabase/migrations/` as the sole reviewed SQL history. One executor under migration_owner applies ordered changes. No ORM history or runtime DDL. Use foreign keys, uniqueness, checks, UTC events and spatial and similarity indexes. Separate restricted identity, credential and health records.

* Directory links provider, facility, site, service and effective specialty history. Record source, authority, rights, version, retrieval, reviewer, verification events and freshness per field. Stage authorized datasets, normalize, deduplicate and manually verify before publication. Self-reported or unknown → pending → verified → stale or revoked. Only currently verified active sites and capabilities qualify. Exclude uncertain status. OWN-004 leaves expiry and moderation thresholds unset. Listing reports enter human review with correction, appeal and audit.
* Identity links actor, subject, membership, consent, delegation and optional history session. Credential evidence stays private. Maintain erasure tombstones and minimal audit events separately.
* Knowledge connects localized symptoms, conditions and specialties by evidence-versioned edges. Draft → reviewed → signed candidate → eligible only under live controls. Revocation excludes a release permanently. Store authorization separately from revocation events and stop state. The cohort schema belongs to SAFETY.

Registry starts empty. No protected scraping or claims of national coverage. See [rights gates](RISK_REGISTER.md).

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

---
document_id: DO-RELEASE-CONTROLS
version: 0.3.1
status: review-required
---

# Proposed release authorization

Default deny. A feature flag, signature alone or prior successful check cannot enable assessment. Architecture review, qualified governance, owner authorization and executable verification remain pending.

* Freeze a release ID, immutable knowledge and rules bundle digest, cohort configuration digest, engine compatibility constraint, approved cohort and language combinations, validity interval, evidence digests and independent authorized approvals in a signed authorization. Bind all evidence to the same release. Require two distinct authorized approvers with independent roles. Validate identity, purpose, signature and current key authorization against a separately trusted registry. Algorithm, custody, rotation and trust policy await review. OWN-005 leaves expiry policy unset.
* Keep revocation events keyed by release and signer outside the signed record. Maintain separate emergency-stop state that can halt service without changing the bundle or authorization. Restrict stop and recovery to authorized roles. Record actor, reason, time, affected digest and decision in protected append-only audit history without patient payloads.
* At runtime verify integrity, approvers, engine, exact scope, trusted time and validity, current revocations and stop state. Reject expired, premature, synthetic, missing, stale, replayed, conflicting or unreachable status. Fail closed across replicas and in-flight responses. Never reactivate a revoked authorization. Require reviewed recovery and full revalidation after a stop or rollback.
* Measure propagation to every serving instance under outages. Five seconds is a proposed, unverified target. No enforcement or drill is established. See [release dependencies](../RELEASE_CHECKLIST.md).

> [Clinical restrictions](../SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

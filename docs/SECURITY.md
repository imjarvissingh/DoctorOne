---
document_id: DO-SECURITY
version: 0.3.1
status: review-required
---

# Security and privacy requirements

Deny by default. Validate tokens, audience, session and current role in the API. Proxy checks alone are insufficient. Use TLS, encrypted storage and backups, administrator MFA, least privilege, input bounds and parameterized queries. Threats include tenant crossover, injection, false credentials, scraping, stolen tokens and dependency compromise.

For each protected operation begin a transaction on one pooled connection. Bind verified actor context transaction-locally with SET LOCAL semantics. Never trust request-supplied roles. Use non-owner app_user with NOBYPASSRLS, no privileged inheritance or escalation. ENABLE and FORCE row-level security with explicit USING and WITH CHECK. Deny missing or invalid context. Commit or roll back before reuse. Test [D1–D7](TESTING.md).

Require subject, actor, purpose, actions, scope, legal basis, expiry and live revocation checks for delegation. Serialize access against withdrawal. Recheck reviewer assignment and session at credential redemption. Use short-lived single-use mediated downloads with revocation checks. Never publish credential URLs.

Guest assessment is ephemeral. Require separate informed opt-in, verified caregiver authority, withdrawal, export, retention limits and deletion for saved history. No child targeting or behavioral tracking. Keep symptoms, precise location and identifiers out of URLs, analytics, referrers, traces and logs. Use POST bodies, Cache-Control no-store, Referrer-Policy no-referrer and route-template logging without payloads. Redact errors and crash reports.

Rotate opaque refresh tokens in native secure storage. Exclude backups, clear on logout and handle reinstall residue. On oversize or native failure require reauthentication. Never fall back to plaintext or AsyncStorage. No secrets, patient records or restricted data in docs, fixtures or CI.

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

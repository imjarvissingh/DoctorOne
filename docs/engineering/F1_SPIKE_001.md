---
document_id: DO-F1-SPIKE-001
version: 0.3.1
status: review-required
---

# F1-SPIKE-001 · Compatibility evidence

Unexecuted. After owner review and separate authorization, evaluate a disposable local workspace before foundation implementation. Work in order, using only synthetic fixtures. No real patients, healthcare ingestion, production medical rules, public assessment, deployment, paid infrastructure, booking, payments, full features or unnecessary cloud configuration.

For each check record exact commands, exit codes, observed versions, environment including device where relevant, SHA and redacted artifact link. A missing prerequisite blocks that check and its dependents. Never infer runtime success from connectors. Hand off blocked IDs, missing capabilities and reproducible procedure to a capable executor. Keep unrelated observations separate. Repeat failed and dependent checks after correction.

| Check | Basis | Prerequisite | Procedure | Expected and required for acceptance | Artifact | Blocks on failure | Recovery | Actual | Environment | SHA |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F1-01 | OWN-008 | Authorized host | Inventory OS, architecture, RAM, disk, JDK, Android SDK/NDK, emulator or device and local database tools | Record real versions, device API and gaps | inventory | Host discovery | Obtain missing capability | Not run | Pending | Pending |
| F1-02 | ADR-001 | Shell and support records | Run node -v and pnpm -v and compare support and engines | Supported LTS and compatible pnpm | version log | Tuple | Change candidate | Not run | Pending | Pending |
| F1-03 | ADR-001 | Temporary workspace | Resolve minimal web, Android, API and shared contracts with strict peer checks. Inspect pnpm why react per client | One React runtime per client without forced shared version | peer tree | Workspace | Isolate peers | Not run | Pending | Pending |
| F1-04 | ADR-005 | Patched web peers | Check advisories, run next build and next start locally, use Playwright to probe guest shell and sensitive transport | Boot succeeds, paired React DOM, no URL leaks, GET rejected, no-store | build and headers | Web | Patch and repeat | Not run | Pending | Pending |
| F1-05 | ADR-006 | Supported SDK and Android toolchain | Check SDK-owned React Native and React tuple, expo-doctor, expo run:android and boot. Inspect engine memory under repeat launch | Clean doctor, native boot and no observed crash or unresolved regression | device log | Android | Retest supported tuple | Not run | Pending | Pending |
| F1-06 | NFR-06 | Native test host | Exercise secure write, read, rotation, logout, reinstall, backup exclusion, oversized and failed writes | No plaintext fallback or reusable stale token | redacted trace | Android | Block auth and repair | Not run | Pending | Pending |
| F1-07 | ADR-002 | NestJS reference fixture | Run tsc --noEmit, conventional compiled build, boot and Jest unit and end-to-end tests. Inspect injection, OpenAPI and Zod rejection | Clean exits, resolved dependencies and matching schema | test report | API | Keep reference and fix | Not run | Pending | Pending |
| F1-08 | ADR-003 | Disposable local PostgreSQL | Enable PostGIS and pg_trgm locally, exercise indexed distance and similarity on fake sites | Correct known matches and inspectable plans | SQL transcript | Database | Resolve extension support | Not run | Pending | Pending |
| F1-09 | OWN-001 | Empty local databases | Apply sole reviewed history in supabase/migrations/ twice on fresh targets via one executor, rerun on applied target and test failed migration recovery | Identical schemas, no pending changes or duplicate DDL, recoverable failure | schema diff | Schema | Repair SQL then replay | Not run | Pending | Pending |
| F1-10 | ADR-004 | Reviewed schema | Compare Drizzle mapping, transaction rollback and parameter binding to direct SQL without ORM migrations | Equivalent results and no extra history | comparison | ORM selection only | Defer ORM if incompatible | Not run | Pending | Pending |
| F1-11 | NFR-03 | Transaction pool and separate roles | Run TESTING D1–D7 through PgBouncer in transaction mode including reuse, errors and concurrent revocation | Every isolation assertion succeeds | case log | Security | Stop on leakage and repeat suite | Not run | Pending | Pending |
| F1-12 | ADR-012 | Isolated artificial harness | Use fake keys, synthetic approvals and artificial intervals. Run all negative and terminal tests in TESTING, including live stop during request and public fixture rejection | No unauthorized result, sealed outcomes preserved, record halt latency without certifying target | case matrix | Isolation | Keep disabled and repair | Not run | Pending | Pending |
| F1-13 | ADR-001 | Candidate lock and clean copy | Repeat pnpm install --frozen-lockfile in clean environments and rerun builds | Zero exit, unchanged lock and same resolved tuple | lock digest and logs | Reproduction | Reconcile drift | Not run | Pending | Pending |
| F1-14 | NFR-11 | Local checks and proposed jobs | Rehearse TESTING PR checks locally, map native, scheduled and release triggers, exercise a failing fixture | Required failures block, clean checks pass, no secrets or paid jobs | gate matrix | CI plan | Repair missing gate | Not run | Pending | Pending |

Return supported tuple candidates, peer and advisory evidence, unresolved risks and recommendation. No final pin until evidence review. Require all mandatory checks for foundation recommendation. A documented negative Drizzle evaluation can close the evaluation with ORM adoption deferred. This experiment cannot qualify a clinical or public release.

> [Clinical restrictions](../SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

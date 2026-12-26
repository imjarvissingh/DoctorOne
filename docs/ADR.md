# Architecture decision register
ADR-001 approved product: India, bilingual, web/Android, optional accounts, all ages, no paid AI, free essentials, hybrid acquisition, phased MVP.
ADR-002 selected engineering baseline: TypeScript monorepo, Next.js and Expo separate UI, NestJS REST; rationale shared contracts and searchable web, Android native; alternative Flutter or PWA only rejected for initial shared TS and approved platforms. Compatibility spike pending.
ADR-003 selected Postgres relational graph + PostGIS/pg_trgm; avoid graph DB and external search until measured need.
ADR-004 selected Supabase Auth/Storage/Postgres tooling; managed vs self-host and cost/region pending; no provisioning.
ADR-005 deterministic clinical rules and versioned graph; no LLM dependency; clinical sign-off mandatory.
ADR-006 GitHub canonical reviewed docs, Drive snapshots; public repo only sanitized materials.
ADR template: ID, date, status, context, options, decision, tradeoffs, evidence, rollback, owner. Changes require reviewed PR; do not silently supersede.

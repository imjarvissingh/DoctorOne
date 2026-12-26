---
document_id: DO-TRD
version: 0.3.1
status: review-required
---

# Technical direction

Use strict TypeScript in a pnpm monorepo on supported Node.js LTS. Next.js and React serve web. Expo and React Native target Android. Share Zod contracts, generated client types, locale resources and tokens while isolating UI and React peers. F1 determines every supported dependency tuple. All archived pins, minimum patches and “latest” claims require fresh advisory, maintenance and compatibility evidence. No manual Hermes pin.

Use a NestJS modular monolith, REST and OpenAPI, PostgreSQL relational knowledge graph, PostGIS and pg_trgm. DATA governs migration ownership. Drizzle and Supabase Auth are candidates. Keep hosting and storage portable. Cloudflare and OpenNext are unnecessary locally. No extra graph store, Redis, search service or microservices without measured need.

Use conventional NestJS TypeScript and Jest, Playwright and GitHub Actions. Evaluate Maestro for Android and Vitest for pure packages. SWC requires measured parity. See the [system boundaries](architecture/SYSTEM.md) and [experiment](engineering/F1_SPIKE_001.md).

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

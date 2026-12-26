---
document_id: DO-README
version: 0.3.1
status: review-required
---

# DoctorOne

India-first healthcare information and doctor and hospital discovery, as a website and an Android
app, in English and Hindi.

**This is an unreleased first build.** It is not deployed, has had no security scan and holds only
sample data. It is not medical advice. Symptom assessment is switched off because no clinician has
approved any rules. In an emergency in India, call 112.

## What is in it

| Folder                | What it holds                                                        |
| --------------------- | -------------------------------------------------------------------- |
| `apps/api`            | NestJS API over PostgreSQL with PostGIS and row-level security       |
| `apps/web`            | Next.js website; the main journeys work without JavaScript           |
| `apps/mobile`         | Expo (React Native) Android app                                      |
| `packages/contracts`  | Shared types, request checks, API client and English and Hindi text  |
| `supabase/migrations` | The only database schema history                                     |
| `scripts`             | Local setup, open-data imports, reviewer accounts and erasure replay |

People can search for doctors and hospitals without an account, report a wrong listing, and
optionally create an account. Doctors and facilities ask for a listing, upload proof and wait for a
reviewer. No listing is ranked by payment.

## Run it on your machine

You need Node 24.9 or newer (24.x), pnpm 10.28 and PostgreSQL 16 with PostGIS
(`docker compose up -d db` starts one).

```sh
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env            # then change both passwords
set -a; . ./.env; set +a
pnpm db:migrate
pnpm db:local-setup             # lets the API's database role log in
pnpm db:seed:synthetic          # made-up sample listings
pnpm build
node apps/api/dist/main.js      # API on port 3001
INSECURE_COOKIES=true pnpm --filter @doctorone/web start   # website on port 3000
pnpm --filter @doctorone/mobile start                      # Android app, needs an emulator or phone
```

To make a reviewer account, set `REVIEWER_EMAIL` and `REVIEWER_PASSWORD` in your shell and run
`pnpm reviewer:create`.

### Sign-in

- **New accounts** verify their email address with a six-digit code before they can use anything
  beyond deleting or downloading the account. An address left unverified for a day can be signed up
  again.
- **Reviewers** also need an authenticator app. The first sign-in emails a code, then shows a key to
  add to the app and ten recovery codes. The second step lasts 12 hours.
- **Lost authenticator and recovery codes:** set `REVIEWER_EMAIL` and run
  `pnpm reviewer:reset-second-factor`.
- **Locally**, mail is not sent. Each message is a file in `.mail/`; read the code there.

## Checks

The tests empty and rebuild a local database named `doctorone_test`, owned by a role named
`doctorone_owner` with the password `local-only`, with `postgis` and `pg_trgm` installed
(`.github/workflows/ci.yml` shows the commands).

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @doctorone/web run test:http   # website journeys over HTTP
pnpm --filter @doctorone/web run test:e2e    # in a browser; needs Playwright's Chromium
```

## Before any deployment

- Run the API and website with `NODE_ENV=production`. The production checks depend on it.
- Put both behind a proxy that sets `X-Forwarded-For`, and set `TRUST_PROXY_HOPS` to the number of
  proxies in front of the API (the website counts as one when nothing else sits between). Rate limits
  count per address, so a wrong number either lumps every visitor together or lets a caller choose
  their address. A website reached directly, with no proxy, passes on whatever address a caller
  claims.
- Set up outgoing mail: choose a mail provider, verify your sending domain (SPF, DKIM, DMARC), and
  set `MAIL_TRANSPORT=http`, `MAIL_HTTP_URL`, `MAIL_HTTP_TOKEN` and `MAIL_FROM`. The API posts
  `{from, to, subject, text}` as JSON with a bearer token. A provider that expects another shape
  needs a small relay, or a new transport in `apps/api/src/mail/mailer.ts`.
- Set `MFA_ENCRYPTION_KEY` (`openssl rand -base64 32`) and keep it with your other secrets. Losing or
  changing it means every reviewer sets up the authenticator again, after
  `pnpm reviewer:reset-second-factor`.
- The list of what is still open before real data is in
  [the results file](docs/engineering/F1_SPIKE_001_RESULTS.md).

## Open data

Nothing is downloaded or committed for you.

- **Hospitals:** download the National Hospital Directory from data.gov.in
  (Government Open Data Licence - India), then run
  `pnpm import:hospitals --file <file.csv> --as-of YYYY-MM-DD`. Add `--dry-run` to only count rows.
  Records are unverified and stay hidden unless `SHOW_UNVERIFIED_SOURCES=true` and the person asks
  to see them.
- **Conditions:** `pnpm import:conditions --medlineplus <file.xml> --as-of YYYY-MM-DD` or
  `--doid <file.obo>` (Disease Ontology, CC0). Pages are drafts that only reviewers can see.
  `pnpm condition:publish --slug <slug> --locale en --approval-ref <reference>` publishes one, and is
  only for a page a clinician has approved. MedlinePlus material from third parties is not reusable
  and is stripped on import; check the result before publishing.
- **Doctors:** no open bulk list is used. Doctors register themselves and are verified.

## Status and limits

[Compatibility results](docs/engineering/F1_SPIKE_001_RESULTS.md) list what ran, what did not, and
what is still missing.

## Specifications

Start with the [engineering index](docs/INDEX.md) and the [contributor guide](CONTRIBUTING.md). The
specifications are proposals awaiting review. The [status page](docs/STATUS.md) was written before
the app was built.

> [Clinical restrictions](docs/SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.

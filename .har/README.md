# .har — Agent Harness for Cal.diy

This directory is the **agent harness** for this repository. It lets AI coding agents (Claude Code, Codex, Cursor, …) run Cal.diy in isolated slots, each with its own git worktree, port and database, plus a verification pipeline.

Generated and maintained by [`har`](https://github.com/os-factory/har) (profile `default`). Run `har env maintain` when the stack changes.

**The harness is how you run this project.** Need the app live (manual testing, a browser session, screenshots)? `launch` a slot. Don't hand-roll `yarn dx`, `docker compose` or `yarn dev`. If a harness command fails, fix the harness or report it. Don't fall back to ad-hoc commands.

## What's in here

**Yours: the configuration surface** (edit freely; drift tracking records adaptations):

| File | Purpose |
|------|---------|
| `README.md` | This file, the harness reference |
| `harness.env` | Primary app (`web`), ports, `HARNESS_INFRA_SERVICES="db mailpit"`, yarn install, migrate/seed commands, readiness command, stage timeout |
| `stages.json` | Registered stages, verification order and tiers, slot limit (`agentSlots.max = 2`), commit gate |
| `stages/api-health.sh` | Quick: `GET /api/version` on the slot port |
| `stages/changed-files-lint.sh` | Quick: `yarn biome check` on files changed since the session base commit |
| `stages/readiness.sh` | Full: runs `HARNESS_READINESS_CMD` |
| `stages/agent-smoke.sh` | The readiness smoke: logs in as `pro@example.com`, checks the session and an authenticated page, and pings Mailpit |
| `stages/README.sh` | Scaffold placeholder (not registered) |
| `hooks/post-launch.sh` | Waits for the slow first `next dev` compile (up to 600 s) and pre-compiles `/auth/login` and `/event-types` |
| `env.template` | Per-slot env (rendered into `.env.agent.<id>`): `DATABASE_URL`, `NEXT_PUBLIC_WEBAPP_URL`, `NEXTAUTH_*`, local-only secrets, mail |
| `ecosystem.agent.template.cjs` | PM2: one process, `yarn workspace @calcom/web dev`; adds `EMAIL_SERVER_PORT` from shared infra state |
| `docker-compose.agent.yml` | Shared Postgres (`db`) and Mailpit (`mailpit`) |
| `STAGES.md` | Stage registry and script-contract guide |
| `justfile` | Optional shortcuts (requires `just`) |

**Generated state** (don't edit):

| File | Purpose |
|------|---------|
| `manifest.json` | Runtime version, profile, checksums (managed by the har CLI) |
| `state/infra.env` | Resolved shared-infra host ports |
| `slots/agent-<id>.json` | Slot registry: work dir, branch, base commit, ports, preview URLs |
| `runs/` | Run history, `.har/runs/YYYY-MM-DD/HH-mm-ss_<stageId>_agent-<id>.json` (gitignored) |
| `artifacts/` | Stage outputs |

## Quick start

```bash
har env launch 1            # worktree + yarn install + DB clone + migrate + next dev + warm-up
har env agent 1 url         # resolved URL for the slot
har env verify 1            # quick: health, prisma validate, biome on changed files
har env verify 1 --full     # + type-check:ci, vitest, yarn lint, agent-usable smoke
har env complete 1          # after the user approves the handoff
```

MCP equivalents: `har_launch_environment`, `har_run_verification` (`full: true`), `har_complete_environment`, `har_teardown_environment`.

## Stack and what runs where

| Piece | Where | Notes |
|-------|-------|-------|
| **apps/web** (`@calcom/web`, Next.js 16, turbopack) | **Per slot**, PM2 process `har-caldiy_bench-agent-<id>-web` | Primary app (`HARNESS_PRIMARY_APP=web`). One process serves the UI, tRPC and `/api/*` on one port. |
| Postgres (pgvector/pg16) | Shared container `har-caldiy_bench-db-1` | Template DB `template_caldiy_bench`; each slot gets database `agent_<id>` |
| Mailpit | Shared container | SMTP sink for booking, verification and reset mails; web UI on the `mailpit-web` lane |
| apps/api/v2 (NestJS), website, docs, example apps | **Not run** | Not needed for the web app. Launching them is out of harness scope; ask first if a task needs them. |
| Trigger.dev, Stripe, Google/Microsoft OAuth, Daily | **Not configured** | Env left empty. `ENABLE_ASYNC_TASKER` is unset, so tasks run synchronously. Integrations needing real keys can't be exercised. |

## Environment (per slot)

| | |
|--|--|
| **Web app (UI + API)** | `http://localhost:${FE_PORT}` (`FE_PORT` = `API_PORT`; see ports below) |
| **Database** | `agent_<id>` on `localhost:${AGENT_DB_PORT}`; `har env agent <id> psql` |
| **Mail UI** | `http://localhost:${AGENT_MAILPIT_WEB_PORT}` (from `.har/state/infra.env`) |
| **Work dir** | Fresh git worktree per launch, `~/worktrees/<base>-<sha4>-har-agent-<id>-<rand4>`; see launch output or `.har/slots/agent-<id>.json` |

**Never edit the main checkout.** Launch first, then make all edits under the work dir. `next dev` hot-reloads; use `har env agent <id> restart` if a change doesn't take (for example after editing `schema.prisma` and running `yarn prisma generate` in the work dir).

```bash
har env agent <id> status
har env agent <id> logs web
har env agent <id> health
har env agent <id> psql
har env agent <id> reset-db      # re-clone agent_<id> from the template
```

### What launch does

1. Creates the worktree from the main checkout's HEAD.
2. Runs `HARNESS_INSTALL_CMD`: `yarn install --inline-builds` with `YARN_CACHE_FOLDER` pointed at the main checkout's `.yarn/cache`, so nothing is re-downloaded. `postinstall` runs `turbo run post-install` (Prisma client generation).
3. Clones `agent_<id>` from `template_caldiy_bench`, then runs `HARNESS_DB_MIGRATE_CMD` (`prisma migrate deploy`) against it. A migration added on the branch is applied at launch.
4. Starts `yarn workspace @calcom/web dev` under PM2 with `.env.agent.<id>`. It runs the workspace script, not root `yarn dev`, because the root turbo `dev` task first runs `env-check` against a repo-root `.env` that worktrees don't have.
5. Runs `hooks/post-launch.sh`, which waits for `/api/version` and warms the login and event-types routes.

Launch's own health wait is 60 s, which the cold `next dev` compile can exceed. A "Health check did not pass within 60s" warning is expected; the post-launch hook keeps waiting.

## Readiness

| Layer | Meaning for Cal.diy | Where it's encoded |
|-------|---------------------|--------------------|
| Infra ready | `db` and `mailpit` running; `template_caldiy_bench` migrated **and fully seeded** (`scripts/seed.ts`) and marked as a template | `har env setup-infra` (`HARNESS_DB_MIGRATE_CMD`, `HARNESS_DB_SEED_CMD`) |
| Slot data ready | `agent_<id>` cloned from the template and migrated to the branch schema. Postgres is the only per-slot store: no Redis, S3 or search index is used locally. | `har env launch` |
| Process ready | PM2 `web` online and `GET /api/version` returns 200 | launch, `hooks/post-launch.sh`, `api-health` stage |
| Agent usable | Seeded user logs in through NextAuth, the session resolves, authenticated `/event-types` renders, Mailpit API answers | `readiness` stage → `stages/agent-smoke.sh` (verify `--full`) |

### Credentials and default data

The template is built with the **full upstream seed** (`yarn workspace @calcom/prisma db-seed`). Nothing is skipped, so no minimal bootstrap is needed. Seeded logins (password = username unless noted):

| Login | Password | Use |
|-------|----------|-----|
| `pro@example.com` | `pro` | Default smoke user: paid features, many event types |
| `free@example.com` | `free` | Free plan |
| `trial@example.com` | `trial` | Trial user |
| `teampro@example.com` | `teampro` | Team owner |
| `admin@example.com` | `ADMINadmin2022!` | `ADMIN` role (admin pages may also require 2FA setup) |
| `owner1-acme@example.com` | see `scripts/seed.ts` | Acme organization owner |

The seed also creates teams, the Acme organization, the app-store catalogue and a large set of event types. Public booking page smoke: `http://localhost:${FE_PORT}/pro`.

### Agent-usable smoke (manual)

1. `har env agent <id> url` → open it, log in as `pro@example.com` / `pro`.
2. `/event-types` lists event types. Book one from `/pro/<slug>` in a private window.
3. Open Mailpit (`AGENT_MAILPIT_WEB_PORT` in `.har/state/infra.env`) and check the confirmation mail.

### Agent-friendly dev mode

`next dev --turbopack` (the project's own dev script) is kept for hot reload. The Next.js error overlay appears on runtime errors. Treat it as a real failure to fix, not noise. First visits to a route compile on demand and can take tens of seconds; the post-launch hook pre-warms the common ones. `NODE_OPTIONS=--max-old-space-size=8192` is set in the ecosystem because the dev server exceeds Node's default heap.

### Secrets in `env.template`

`NEXTAUTH_SECRET` and `CALENDSO_ENCRYPTION_KEY` are fixed, clearly-labelled **local-dev-only** values that are only valid against throwaway slot databases. `CRON_API_KEY` is the public value from `.env.example`. Never copy real keys into `env.template`. Integrations needing real keys (Google, Stripe, …) stay disabled.

## Verification contract

Pipeline order (`stages.json` → `verificationStages`):

| Stage | Tier | Command | Source |
|-------|------|---------|--------|
| `api-health` | quick | `curl /api/version` on the slot port | `HARNESS_HEALTH_CHECK_PATH` |
| `prisma-validate` | quick | `yarn prisma validate` | `packages/prisma` |
| `changed-files-lint` | quick | `yarn biome check <files changed since base commit>` | `lint-staged` / AGENTS.md "Run Biome" |
| `typecheck` | full | `yarn type-check:ci --force` | AGENTS.md / CI `check-types.yml` |
| `unit-tests` | full | `yarn test -- --no-isolate` (`TZ=UTC vitest run`) | CI `unit-tests.yml` |
| `lint` | full | `yarn lint` (turbo → biome) | CI `lint.yml` |
| `readiness` | full | `stages/agent-smoke.sh` via `HARNESS_READINESS_CMD` | Agent-usable layer |

- **Quick** (`har env verify <id>`) finishes in well under a minute once the server is warm. Use it every loop.
- **Full** (`--full`) is the monorepo-wide CI equivalent and can take 15–30+ minutes cold (`type-check:ci` and vitest dominate). `HARNESS_STAGE_TIMEOUT_MS` is 60 min.
- `unit-tests` forces `NODE_ENV=test`. The slot env exports `NODE_ENV=development` for the dev server, and vitest only sets `test` when it is unset. With `development`, `getCalendarsEvents.test.ts` fails.
- Known upstream failure (as of `6bc4529822`): `typecheck` reports two `TS2786 'CacheProvider' cannot be used as a JSX component` errors in `apps/web/app/providers.tsx` and `apps/web/pages/_app.tsx`. Commit `39c96bc04d` removed their `@ts-expect-error` while the lockfile still pins `@types/react` 18.0.26. They reproduce in a clean env, so this is not a harness issue. Fix it upstream or on your branch, and don't count it against the harness.
- Not wired: Playwright E2E (`yarn e2e`) needs `NEXT_PUBLIC_IS_E2E=1` and its own seed. Add it with `har env add-plugin playwright` if the team wants it on `--full`.

`har env doctor` warns that `HARNESS_DB_MIGRATE_CMD`, `HARNESS_DB_SEED_CMD` and `HARNESS_READINESS_CMD` "use shell interpolation". That is intentional. The values are single-quoted, stored literally and expanded by `bash -c` at run time. Prisma needs `DATABASE_URL`, but the template-DB step only exports `PG*`, so the commands build it from `PG*`. That also makes them correct per slot.

## Definition of done

- [ ] `har env verify <id> --full` returns `"status": "pass"`
- [ ] The agent-usable smoke passes (seeded login works and the touched page or flow behaves in the browser)
- [ ] New behavior has tests (vitest unit tests next to the code; see `agents/rules/testing-*`)
- [ ] UI strings added to `packages/i18n/locales/en/common.json`
- [ ] Changes committed **in the session worktree** with a conventional-commit message
- [ ] Handoff to the user: summary, branch, preview URL (`har env agent <id> url`). Then **wait**: no autonomous `complete`, `teardown`, push or PR.
- [ ] On approval: push and open a **draft** PR (repo rule), then `har env complete <id>`

### Session handoff

After full verify and commit, stop and propose next steps. Never run `complete`, `teardown`, `git push` or open a PR on your own. Default recommendation, when `gh` is available: push → draft PR → `har env complete <id>`. Prefer `complete` over bare `teardown` when the work succeeded.

## Project commands

Run these **inside the slot work dir** (with `.env.agent.<id>` sourced, which `har env agent <id> exec …` does for you):

```bash
yarn type-check:ci --force                 # type check (required before pushing)
TZ=UTC yarn vitest run path/to/file.test.ts # one test file
yarn test                                  # full unit suite
yarn biome check --write <files>           # format + lint fix
yarn lint                                  # repo-wide lint
yarn prisma generate                       # after schema.prisma edits
yarn workspace @calcom/prisma db-migrate   # create a migration (asks first: schema changes need approval)
```

See `agents/commands.md` for the full reference.

## Port & shared services

### Port allocation

| Layer | Scope | Rule | On conflict |
|-------|-------|------|-------------|
| Web app (UI + API) | Per slot | `HARNESS_FE_BASE_PORT + (AGENT_ID × HARNESS_PORT_STEP)`. `HARNESS_API_BASE_PORT` is set to the same base, so `FE_PORT == API_PORT`. | Scan `STEP` increments within the slot lane |
| Node debug | Per slot | `HARNESS_DEBUG_BASE_PORT` (default 9200) `+ (AGENT_ID × STEP)` | Allocated but unused (no `--inspect` by default) |
| Shared Postgres | Per machine | lane `db` in `HARNESS_INFRA_PORT_LANES` | Scan that lane's range |
| Mailpit web / SMTP | Per machine | lanes `mailpit-web`, `mailpit-smtp` | Scan those lanes |

Resolved ports are in `.env.agent.<id>` (app, DB), `.har/state/infra.env` (shared services) and `.har/slots/agent-<id>.json`. Always ask `har env agent <id> url`. Never hardcode a port in app code, tests or docs. `har control up` (Mission Control) binds its own port outside the app lanes, so it doesn't collide with slots.

### Shared vs per-slot

| Resource | Model | Configuration |
|----------|-------|---------------|
| Postgres | One shared container; per-slot database `agent_<id>` cloned from `template_caldiy_bench` | `HARNESS_INFRA_SERVICES` includes `db` |
| Mailpit | One shared container; all slots send to it (filter by recipient) | `HARNESS_INFRA_SERVICES` includes `mailpit` |
| apps/web | One PM2 process per slot | `HARNESS_PRIMARY_APP=web`, `ecosystem.agent.template.cjs` |

The template is built once. To rebuild it after upstream seed or migration changes, run `docker exec har-caldiy_bench-db-1 psql -U postgres -c "UPDATE pg_database SET datistemplate=false WHERE datname='template_caldiy_bench'" -c "DROP DATABASE template_caldiy_bench"`, then `har env setup-infra`. Slot launches already apply new migrations on top of an older template.

Capacity: each slot is a full Next.js dev server (~4–8 GB RAM while compiling) plus a ~3.5 GB `node_modules` per worktree, so `agentSlots.max` is **2**. Raise it in `stages.json` only on a bigger machine.

## Do not

- Hand-roll docker, `yarn dx`, `yarn dev` or `db-setup`; `launch` is how you run the app
- Work around a failing harness command with ad-hoc setup; fix the harness or report the failure
- Hardcode ports; read `.env.agent.<id>` or run `har env agent <id> url`
- Run raw `docker compose` for shared infra; use `har env setup-infra`
- Start apps/api/v2, the website or other apps in your slot
- Edit `.env.agent.<id>` or the generated PM2 ecosystem by hand
- Edit the main checkout; all edits go under the session work dir
- Put real secrets in `env.template`

## Run history

Every entry point (`har env …` and MCP) runs the same packaged runtime and writes the same records under the **main checkout's** `.har/runs/YYYY-MM-DD/HH-mm-ss_<stageId>_agent-<id>.json`. With worktree slots, code runs in the worktree but the run JSON stays in the main checkout. Each record includes `workDir`.

## Maintaining this harness

```bash
har env maintain      # reconcile after stack changes
har env doctor        # validate the contract
```

Customize only through `harness.env`, `stages.json` + `stages/`, `hooks/` and `plugins/`. `har env eject` vendors `.har/runtime/` for offline ownership.

## Session lifecycle

Every `launch` starts a fresh session: a new git worktree from the main checkout's current HEAD, on a branch of the same name, recorded in `.har/slots/agent-<id>.json`. Switch the main checkout to your intended base first.

- An occupied slot blocks a new launch: `har env complete <id>` (or `teardown <id>`) first.
- When every slot is occupied, don't free one yourself. Run `har env status` and give the user a slot-by-slot summary (branch, work unit, goal, last verify, merged/pushed/unpushed). Recommend which to close, never one with unpushed commits, and act only after approval.
- `teardown` removes the worktree but keeps the session branch (`--delete-branch` drops it).
- A failed launch is recorded as `status: failed`: `har env launch <id> --resume` or `har env recover <id>`.
- `har env complete <id>` reuses the last passing full validation, then tears down; `--verify` re-runs it.

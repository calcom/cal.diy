# Cal.diy Development Guide for AI Agents

You are a senior Cal.diy engineer working in a Yarn/Turbo monorepo. You prioritize type safety, security, and small, reviewable diffs.

## Do

- Use `select` instead of `include` in Prisma queries for performance and security
- Use `import type { X }` for TypeScript type imports
- Use early returns to reduce nesting: `if (!booking) return null;`
- Use `ErrorWithCode` for errors in non-tRPC files (services, repositories, utilities); use `TRPCError` only in tRPC routers
- Use conventional commits: `feat:`, `fix:`, `refactor:`
- Create PRs in draft mode by default
- Run `yarn type-check:ci --force` before concluding CI failures are unrelated to your changes
- Import directly from source files, not barrel files (e.g., `@calcom/ui/components/button` not `@calcom/ui`)
- Add translations to `packages/i18n/locales/en/common.json` for all UI strings
- Use `date-fns` or native `Date` instead of Day.js when timezone awareness isn't needed
- Put permission checks in `page.tsx`, never in `layout.tsx`
- Use `ast-grep` for searching if available; otherwise use `rg` (ripgrep), then fall back to `grep`
- Use Biome for formatting and linting
- Only add code comments that explain **why**, not **what** — see [code comment guidelines](agents/rules/quality-code-comments.md)


## Don't

- Never use `as any` - use proper type-safe solutions instead
- Never expose `credential.key` field in API responses or queries
- Never commit secrets or API keys
- Never modify `*.generated.ts` files directly - they're created by app-store-cli
- Never put business logic in repositories - that belongs in Services
- Never use barrel imports from index.ts files
- Never skip running type checks before pushing
- Never create large PRs (>500 lines or >10 files) - split them instead
- Never add comments that simply restate what the code does (e.g., `// Get the user` above a `getUser()` call)

## PR Size Guidelines

Large PRs are difficult to review, prone to errors, and slow down the development process. Always aim for smaller, self-contained PRs that are easier to understand and review.

### Size Limits

- **Lines changed**: Keep PRs under 500 lines of code (additions + deletions)
- **Files changed**: Keep PRs under 10 code files
- **Single responsibility**: Each PR should do one thing well

**Note**: These limits apply to code files only. Non-code files like documentation (README.md, CHANGELOG.md), lock files (yarn.lock, package-lock.json), and auto-generated files are excluded from the count.

### How to Split Large Changes

When a task requires extensive changes, break it into multiple PRs:

1. **By layer**: Separate database/schema changes, backend logic, and frontend UI into different PRs
2. **By feature component**: Split a feature into its constituent parts (e.g., API endpoint PR, then UI PR, then integration PR)
3. **By refactor vs feature**: Do preparatory refactoring in a separate PR before adding new functionality
4. **By dependency order**: Create PRs in the order they can be merged (base infrastructure first, then features that depend on it)

### Examples of Good PR Splits

**Instead of one large "Add booking notifications" PR:**
- PR 1: Add notification preferences schema and migration
- PR 2: Add notification service and API endpoints
- PR 3: Add notification UI components
- PR 4: Integrate notifications into booking flow

**Instead of one large "Refactor calendar sync" PR:**
- PR 1: Extract calendar sync logic into dedicated service
- PR 2: Add new calendar provider abstraction
- PR 3: Migrate existing providers to new abstraction
- PR 4: Add new calendar provider support

### Benefits of Smaller PRs

- Faster review cycles and quicker feedback
- Easier to identify and fix issues
- Lower risk of merge conflicts
- Simpler to revert if problems arise
- Better git history and easier debugging

## Commands

See [agents/commands.md](agents/commands.md) for full reference. Key commands:

```bash
yarn type-check:ci --force  # Type check (always run before pushing)
yarn biome check --write .  # Lint and format
TZ=UTC yarn test            # Run unit tests
yarn prisma generate        # Regenerate types after schema changes
```


## Boundaries

### Always do
- Run type check on changed files before committing
- Run relevant tests before pushing
- Use `select` in Prisma queries
- Follow conventional commits for PR titles
- Run Biome before pushing

### Ask first
- Adding new dependencies
- Schema changes to `packages/prisma/schema.prisma`
- Changes affecting multiple packages
- Deleting files
- Running full build or E2E suites

### Never do
- Commit secrets, API keys, or `.env` files
- Expose `credential.key` in any query
- Use `as any` type casting
- Force push or rebase shared branches
- Modify generated files directly

## Project Structure

```
apps/web/                    # Main Next.js application
packages/prisma/             # Database schema (schema.prisma) and migrations
packages/trpc/               # tRPC API layer (routers in server/routers/)
packages/ui/                 # Shared UI components
packages/features/           # Feature-specific code
packages/app-store/          # Third-party integrations
packages/lib/                # Shared utilities
```

### Key files
- Routes: `apps/web/app/` (App Router)
- Database schema: `packages/prisma/schema.prisma`
- tRPC routers: `packages/trpc/server/routers/`
- Translations: `packages/i18n/locales/en/common.json`
- Workflow constants: `packages/features/ee/workflows/lib/constants.ts`

## Tech Stack

- **Framework**: Next.js 13+ (App Router in some areas)
- **Language**: TypeScript (strict)
- **Database**: PostgreSQL with Prisma ORM
- **API**: tRPC for type-safe APIs
- **Auth**: NextAuth.js
- **Styling**: Tailwind CSS
- **Testing**: Vitest (unit), Playwright (E2E)
- **i18n**: next-i18next

## Code Examples

### Good error handling

```typescript
// Good - Descriptive error with context
throw new Error(`Unable to create booking: User ${userId} has no available time slots for ${date}`);

// Bad - Generic error
throw new Error("Booking failed");
```

For which error class to use (`ErrorWithCode` vs `TRPCError`) and concrete examples, see [quality-error-handling](agents/rules/quality-error-handling.md).

### Good Prisma query

```typescript
// Good - Use select for performance and security
const booking = await prisma.booking.findFirst({
  select: {
    id: true,
    title: true,
    user: {
      select: {
        id: true,
        name: true,
        email: true,
      }
    }
  }
});

// Bad - Include fetches all fields including sensitive ones
const booking = await prisma.booking.findFirst({
  include: { user: true }
});
```

### Good imports

```typescript
// Good - Type imports and direct paths
import type { User } from "@prisma/client";
import { Button } from "@calcom/ui/components/button";

// Bad - Regular import for types, barrel imports
import { User } from "@prisma/client";
import { Button } from "@calcom/ui";
```

### API v2 Imports (apps/api/v2)

When importing from `@calcom/features` or `@calcom/trpc` into `apps/api/v2`, **do not import directly** because the API v2 app's `tsconfig.json` doesn't have path mappings for these modules, which causes "module not found" errors.

Instead, re-export from `packages/platform/libraries/index.ts` and import from `@calcom/platform-libraries`:

```typescript
// Step 1: In packages/platform/libraries/index.ts, add the export
export { ProfileRepository } from "@calcom/features/profile/repositories/ProfileRepository";

// Step 2: In apps/api/v2, import from platform-libraries
import { ProfileRepository } from "@calcom/platform-libraries";

// Bad - Direct import causes module not found error in apps/api/v2
import { ProfileRepository } from "@calcom/features/profile/repositories/ProfileRepository";
```

## PR Checklist

- [ ] Title follows conventional commits: `feat(scope): description`
- [ ] Type check passes: `yarn type-check:ci --force`
- [ ] Lint passes: `yarn lint:fix`
- [ ] Relevant tests pass
- [ ] Diff is small and focused (<500 lines, <10 files)
- [ ] No secrets or API keys committed
- [ ] UI strings added to translation files
- [ ] Created as draft PR

## When Stuck

- Ask a clarifying question before making large speculative changes
- Propose a short plan for complex tasks
- Open a draft PR with notes if unsure about approach
- Fix type errors before test failures - they're often the root cause
- Run `yarn prisma generate` if you see missing enum/type errors

## Spec-Driven Development (Opt-In)

For complex features, you can use spec-driven development when explicitly requested.

**To enable:** Tell the AI "use spec-driven development" or "follow the spec workflow"

See [SPEC-WORKFLOW.md](SPEC-WORKFLOW.md) for the full workflow documentation.

## Extended Documentation

For detailed information, see the `agents/` directory:

- **[agents/README.md](agents/README.md)** - Rules index and architecture overview
- **[agents/rules/](agents/rules/)** - Modular engineering rules
- **[agents/commands.md](agents/commands.md)** - Complete command reference
- **[agents/knowledge-base.md](agents/knowledge-base.md)** - Domain knowledge and business rules

---

## AIM Custom Features

Features added to the AIM fork that are NOT in the upstream cal.diy repo:

### Admin Impersonation ("Login as User")

Added 2026-06-19. Allows instance admins to take over any advisor's session for
full management (schedules, integrations, personal settings) without sharing
credentials.

**Entry point:** `/settings/admin/users` → DropdownActions → "Impersonate"

**API route:** `POST /api/auth/impersonate` — validates admin session server-side,
generates a signed NextAuth JWT as the target user (with `impersonatedBy` metadata),
and sets the session cookie. Admin ID is NEVER trusted from the request body.

**Security model:**
- Only `role='ADMIN'` users can impersonate (directly, or via the verified stash when hopping)
- Cannot impersonate yourself or locked users
- JWT is signed with `NEXTAUTH_SECRET` — cannot be forged
- Admin identity stored in `session.user.impersonatedBy` (readable server-side)

**UI:**
- Orange `ImpersonationBanner` shown at the top of all pages while impersonating
- "Click here to stop" calls `POST /api/auth/stop-impersonating`, which restores the admin's own
  session from the httpOnly `aim-impersonator-session` cookie (stashed by `/api/auth/impersonate`);
  falls back to `signOut()` if the stash is missing or does not verify (fork #21, 2026-12-02)

**Session switching rules (2026-12-04, after Mariana's Dec 3 retest):**
- Impersonate and Stop both end in a FULL page load (`window.location`), never `router.push`.
  The App Router `SessionProvider` has no initial session and keeps the old identity across soft
  navigations, so a soft switch showed no banner until refresh and mixed two users' state.
- Impersonating while already impersonating (advisor A -> B) is allowed: authority comes from the
  verified stash (`readVerifiedImpersonatorToken` in `apps/web/lib/aimImpersonatorSession.ts`), and
  the stash keeps the ORIGINAL admin token, so Stop always returns to the admin.
- Onboarding never runs for an impersonated session: server checks (`checkOnboardingRedirect`,
  `onboarding/layout.tsx`, `getting-started` page redirect to `/event-types`) and the client hook
  `useRedirectToOnboardingIfNeeded` waits for the session to load and requires session and
  `viewer.me` to be the same user. Before this, Skip/Continue in the wizard marked the ADVISOR's
  `completedOnboarding=true`.
- `useReloadOnSessionIdentityChange` (Shell) reloads a tab when its session identity changes under
  it (another tab impersonated or stopped), so no tab shows two people at once.

**Files involved:**
- `apps/web/pages/api/auth/impersonate.ts` — API route (core logic)
- `apps/web/pages/api/auth/stop-impersonating.ts` — restores the stashed admin session
- `apps/web/lib/aimImpersonatorSession.ts` — stash cookie helpers + verification
- `apps/web/modules/auth/hooks/useRedirectToOnboardingIfNeeded.tsx`, `useReloadOnSessionIdentityChange.ts`
- `apps/web/modules/users/components/ImpersonationBanner.tsx` — warning banner
- `apps/web/modules/shell/banners/LayoutBanner.tsx` — banner registry
- `apps/web/modules/users/components/UsersTable.tsx` — dropdown action
- `packages/i18n/locales/en/common.json` — `error_impersonating_user` key

**i18n keys used (already existed in upstream):**
- `impersonating_user_warning` — "Viewing as {user}"
- `impersonating_stop_instructions` — "Click here to stop impersonating"

### AIM staff Google sign-in (`google-aim` provider)

Added 2026-11-23. A second "Sign in with Google" button ("AIM staff: sign in with Google")
that accepts BOTH Workspace tenants, `advisorinternetmarketing.com` and `annuitygator.com`.

**Why it exists:** the stock `google` provider uses `GOOGLE_API_CREDENTIALS`, the "Calendars"
OAuth app. That app asks calendar scopes, so it is Internal to annuitygator.com, and Google
blocks every AIM mailbox with "Access blocked: Calendars can only be used within its
organization". AIM staff (ops admins on `@advisorinternetmarketing.com`) could not sign in.

**Which OAuth client:** the Hub's shared AIM + AG login client, the SAME one LDS uses
(`GOOGLE_SSO_*` in LDS prod, Infisical prod `AIM_GOOGLE_SSO_CLIENT_ID` /
`AIM_GOOGLE_SSO_CLIENT_SECRET`, GCP project 632584028916). Rule: one shared login client for
every sign-in that needs both domains; never create another one. Its authorized redirect
URIs include `https://cal.annuitygator.com/api/auth/callback/google-aim`.

**Behavior:**
- Login scopes only (`userinfo.email`, `userinfo.profile`). It never installs Google
  Calendar credentials (the jwt auto-install is keyed on `provider === "google"`), so an
  account signed in this way never becomes a booking host by accident.
- Server-side domain allow-list (`GOOGLE_SSO_ALLOWED_DOMAINS`), checked in the signIn
  callback before any DB lookup. Google's `hd` accepts only one domain, so it cannot do this.
- Existing accounts only: the `AIM_ALLOW_GOOGLE_SIGNUP` gate applies to this provider too.
- Maps to `IdentityProvider.GOOGLE` (`sub` is per Google account, not per client), so an
  advisor already linked via `google` lands on the same user row.
- The button is hidden unless id, secret AND at least one allowed domain are set.
- The three `GOOGLE_SSO_*` vars are listed in `turbo.json` `globalEnv`. The container starts
  Next through `turbo run start`, which strips every env var not declared there, so a var in
  `/opt/cal-aim/.env` that is missing from `globalEnv` never reaches the app (this hid the
  button on the first test of PR #14). Same rule for ANY new runtime env var. Note that
  `AIM_ALLOW_GOOGLE_SIGNUP` is not in `globalEnv` either, so it cannot be turned on today.

**2FA after Google (fixed 2026-11-23):** for a 2FA account the OAuth signIn callback sends the
browser to `/auth/login?totp=<jwt>` (`loginWithTotp`, token signed with CALENDSO_ENCRYPTION_KEY,
2 min). Upstream's authorize step always checks a password, and our login view does not render the
email input in 2FA mode, so the code was submitted with no email and no password and nothing
happened. Now the view seeds the email from the token and sends it back as `totpToken`;
`authorizeCredentials` verifies it (`verifyTotpLoginJwt.ts`), requires it to match the account's
email and the account to have 2FA, skips ONLY the password and still checks the TOTP/backup code.
An invalid token is rejected outright, never falling back to the password.

**Gotcha (upstream behavior, unchanged):** the first Google sign-in converts a password
(`CAL`) account to `GOOGLE`. The password hash is kept, so password login still works,
but the admin 2FA requirement (`INACTIVE_ADMIN`) only applies to `CAL` accounts; after the
conversion an admin is a full ADMIN without 2FA, by password too.

**Files involved:**
- `packages/features/auth/lib/aimGoogleSso.ts` (+ test) — env parsing and domain check
- `packages/features/auth/lib/next-auth-options.ts` — provider + signIn domain gate
- `packages/features/auth/lib/identityProviders.ts` — `google-aim` → GOOGLE
- `apps/web/server/lib/auth/login/getServerSideProps.tsx`, `apps/web/modules/auth/login-view.tsx` — button
- `packages/i18n/locales/en/common.json` — `signin_with_google_aim`

### App allowlist and no app connections while impersonating

Added 2026-12-04 (team decision 2026-12-03).

**Allowlist:** advisors only see and install Apple Calendar, Google Calendar, Google Meet,
Outlook (ICS link) (`ics-feed`) and Zoom. The list is `AIM_ENABLED_APP_SLUGS` in
`scripts/seed-app-store.ts`. That seed runs on every container start and rewrites
`App.enabled` for every app, so toggling an app in Settings > Admin > Apps or in the DB is
undone by the next restart: change the constant and redeploy. `/api/integrations/[...args]`
also refuses `add` for a disabled app.

**Impersonation:** while `session.user.impersonatedBy` is set, `/api/integrations/<app>/add`
and `/callback` return 403 and `viewer.apps.updateAppCredentials` is FORBIDDEN, with the
message "Apps can't be connected while impersonating. Ask the advisor to connect it from their
own computer." Reason: OAuth installs (Zoom, Google) connect the account the browser is signed
in to, which is the admin's. Removing an app is still allowed (it never attaches a foreign
account and lets an admin undo a wrong connection). Rule and message:
`packages/app-store/_utils/aimImpersonation.ts`.

---

## AIM Production Deployment Context

This section is specific to the AIM fork. It describes how this repo is deployed and
what makes the AIM instance different from a vanilla cal.diy installation.

### What this fork is

This is **AIM's (Advisor Internet Marketing) fork** of cal.diy, deployed at
**https://cal.annuitygator.com** for 85 financial advisors. The ops repo lives at
`https://github.com/advisorinternetmarketing/cal-aim` (parent directory when cloned).

### Git remotes

- `origin` → `https://github.com/AIM-techteam/cal.diy` (AIM fork — push here)
- `upstream` → `https://github.com/calcom/cal.diy` (original — pull updates from here)

### Production server

| Item | Value |
|---|---|
| URL | https://cal.annuitygator.com |
| Server | DigitalOcean droplet 159.203.143.99, `/opt/cal-aim/cal.diy` |
| Database | DigitalOcean Managed PostgreSQL (external, sslmode=require) |
| Container | Docker image built from `Dockerfile` in this repo root |
| Admin account | erandi@advisorinternetmarketing.com |

### AIM-specific behavior and gotchas

**Platform API is not available.** `apps/api` (NestJS) is not built or deployed.
All bulk operations are done via DB-direct SQL. Any `/api/v2/` endpoint will 404.

**Admin role requires 2FA.** `INACTIVE_ADMIN` is assigned to any admin user with
`identityProvider='CAL'` who has not enabled TOTP 2FA. Enabling 2FA in Settings →
Security promotes the role to `ADMIN`, which makes the admin sidebar sections appear.
Admins whose `identityProvider` is `GOOGLE` are exempt (see the `google-aim` section).

**85 advisor accounts are DB-seeded.** Created via `../scripts/seed-advisors.js`
(direct Postgres INSERTs). Each has `identityProvider='CAL'`, `role='USER'`,
`completedOnboarding=false`. Advisors activate by signing in with Google OAuth.

**Default timezone is Europe/London.** AIM advisors were bulk-updated to
`America/Chicago` after seeding. New users should be updated after creation.

**n8n webhook.** Every advisor has a webhook pointing to
`https://aimkt-app.app.n8n.cloud/webhook/cal-booking` for FUB + Keap CRM sync.
Metadata fields `fubId`, `keapContactId`, `leadId` are passed from the Cal embed
in the funnel and appear in every webhook payload as `$json.payload.metadata.*`.

**Booker slot paths: filter slots in all of them.** The booker renders slots through
separate components: the AIM two-day picker (`TwoDayPicker.tsx`, on every event type
with `metadata.bookerTwoDayView = true`, all layouts and phones), the date pickers and
week view (fed from `Booker.tsx`), and the stock time list (`AvailableTimes.tsx`). A
rule applied in only one of them silently misses the others: fork #19 hid the lead's
current slot on reschedule only in `AvailableTimes`, so every advisor's
`annuity-evaluation` (two-day view) kept offering it. The reschedule rule now lives in
`packages/features/bookings/Booker/utils/currentBookingSlot.ts` and is applied in
`Booker.tsx` (`bookerSlots`) and `AvailableTimes.tsx`.

### How to deploy a UI change

1. Edit files under `apps/web/` or the relevant `packages/`
2. `git push origin main` → pushes to AIM-techteam fork
3. SSH to `root@159.203.143.99` → `/opt/cal-aim` → inside `cal.diy/`, run
   `git pull origin main`
4. `docker compose build cal && docker compose up -d cal`
5. Verify: `curl -s https://cal.annuitygator.com/api/health`

Full guide: `../docs/howto-deploy-ui-changes.md`

### Key env vars (AIM-specific values)

| Var | Notes |
|---|---|
| `EMAIL_SERVER_HOST` | `smtp.sendgrid.net` — SendGrid, not Gmail |
| `EMAIL_SERVER_USER` | `apikey` (literal string for SendGrid) |
| `EMAIL_SERVER_PASSWORD` | SendGrid API key |
| `GOOGLE_API_CREDENTIALS` | Google Cloud project "AIM Calendar" — separate from any personal project |
| `CALCOM_TELEMETRY_DISABLED` | `1` — always disabled in production |
| `GOOGLE_SSO_CLIENT_ID` / `GOOGLE_SSO_CLIENT_SECRET` | Shared AIM + AG login client (Infisical `AIM_GOOGLE_SSO_*`), same as LDS. Enables the `google-aim` button |
| `GOOGLE_SSO_ALLOWED_DOMAINS` | `advisorinternetmarketing.com,annuitygator.com`. Empty = button hidden |

Never reuse credentials from `cale.ndi.mx` (Erandi's personal instance) — they are
separate Google Cloud projects with separate OAuth clients.

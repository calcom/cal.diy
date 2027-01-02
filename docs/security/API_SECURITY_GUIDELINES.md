# API Security Guidelines

These guidelines apply to tRPC routers (`packages/trpc/server/routers/`), API v2 controllers and guards (`apps/api/v2/src/`), webhook handlers, and any service that reads or writes bookings, credentials, or organization data.

## Tenant isolation and IDOR/BOLA prevention

- Every read, update, and delete must be scoped to the caller's `userId`, `teamId`, or `organizationId`, including when the resource is addressed by an opaque ID.
- Fetching a resource's `teamId` does not authorize the caller. Verify membership (or organization ownership) against the authenticated principal before applying the change. Guards such as `apps/api/v2/src/modules/webhooks/guards/is-user-webhook-guard.ts` show the expected pattern: load the resource, compare ownership, then attach it to the request.
- Prefer deriving the tenant from the authenticated session or API key rather than trusting a `teamId` or `userId` supplied in the request body.
- Public booking operations (such as `slotsRouter.reserveSlot` and the API v2 slot reservation controller) have no tenant session; protect them with resource-specific checks (event type, slot, recurrence token) and test those checks explicitly.
- Use Prisma `select` to return only the fields the caller needs. Never return or serialize `credential.key`, hashed secrets, or API keys; trusted integration or payment services may select them internally only when required for the operation (for example, paid-seat handling).

## Authentication, OAuth, and API keys

- Authenticate via the existing NextAuth, API key (`ApiAuthGuard`), or OAuth client strategies; do not add ad-hoc token parsing in individual handlers.
- Respect token expiry and scope. When a route is gated by an OAuth client, check that the client is authorized for the target user or organization and that the requested scope covers the operation.
- Rotate and revoke API keys through the existing service layer. Never log raw keys, bearer tokens, or signed webhook payloads.

## Webhooks

- Sign outbound webhook payloads with the configured secret using HMAC-SHA256 and a timestamp, and compare the received signature in constant time (`crypto.timingSafeEqual`).
- Reject timestamps outside a bounded replay window and deduplicate by event ID — webhook delivery is at-least-once.
- Validate destination URLs before dispatching with `packages/lib/ssrfProtection.ts`: allow only public `https` destinations, resolve the hostname, and reject private, loopback, link-local, cloud metadata and IPv6 unique-local addresses. Ensure the connection uses the validated resolved address, and disable redirect following or re-validate each redirect target.
- Run webhook dispatch outside the booking transaction so a slow or failing endpoint cannot hold a database transaction open.

## CSRF, CORS, rate limiting, and input validation

- Keep state-changing browser requests behind the framework's CSRF protection and same-origin checks; do not relax CORS to `*` on authenticated endpoints.
- Apply rate limits to public endpoints, especially booking creation, rescheduling, and widget endpoints.
- Validate every input with the existing Zod/class-validator DTOs before it reaches a service. Reject unknown or malformed fields rather than coercing them silently.

## Sensitive data, audit logging, and API versioning

- Store secrets encrypted and decrypt only inside the integration service that needs them. Avoid including credentials, email bodies, or attendee PII in application logs or error messages.
- Record who changed a booking, webhook, or organization setting (actor ID, action, target ID, timestamp) in audit records where the existing model supports it.
- Keep API v2 contract changes backwards compatible or versioned; do not change the meaning of an existing field in place.

## Booking race conditions

- Availability checks and booking creation must use a conflict-enforcing mechanism on the relevant slot/event range: an appropriate lock or constraint, or serializable transactions with retry handling. A plain READ COMMITTED transaction does not prevent double-booking.
- On reschedule and cancellation, apply the same conflict protection when re-checking ownership and status alongside the update; a stale status must fail cleanly instead of overwriting another request.

## Security regression tests

When adding or changing an API endpoint or authorization rule, add tests for:

1. An unauthenticated request and an authenticated caller from a different team/organization (both must be rejected).
2. The authorized caller succeeding, asserting only the intended fields are returned.
3. Replay or tampered signatures for webhook handlers, and invalid destination URLs.
4. Concurrent booking attempts for the same slot where applicable.

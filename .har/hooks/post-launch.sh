#!/usr/bin/env bash
# Warm the Next.js dev server after launch. Cal.diy's first compile under
# `next dev` usually exceeds launch's 60 s health wait, so this waits longer
# and pre-compiles the routes agents hit first (login, auth API, event types),
# making the slot usable as soon as launch returns.
set -uo pipefail

: "${AGENT_ID:?}" "${ENV_FILE:?}"
set -a; . "$ENV_FILE"; set +a
BASE="http://localhost:${FE_PORT:?FE_PORT missing from $ENV_FILE}"
TIMEOUT="${HAR_WARMUP_TIMEOUT_SECONDS:-600}"

log() { echo "==> [agent-${AGENT_ID}] post-launch: $*" >&2; }

log "waiting for ${BASE}${HARNESS_HEALTH_CHECK_PATH:-/api/version} (up to ${TIMEOUT}s)..."
elapsed=0
until curl -sf --max-time 30 -o /dev/null "${BASE}${HARNESS_HEALTH_CHECK_PATH:-/api/version}"; do
  sleep 5; elapsed=$((elapsed + 5))
  if [ "$elapsed" -ge "$TIMEOUT" ]; then
    log "health still failing after ${TIMEOUT}s — check: har env agent ${AGENT_ID} logs web"
    exit 1
  fi
done
log "healthy after ~${elapsed}s; warming routes..."
for route in /api/auth/csrf /auth/login /event-types; do
  code="$(curl -s --max-time 300 -o /dev/null -w '%{http_code}' "${BASE}${route}")"
  log "  ${route} → ${code}"
done
log "ready: ${BASE} (log in as pro@example.com / pro)"

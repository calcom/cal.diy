#!/usr/bin/env bash
# "Agent usable" smoke for Cal.diy, run by the `readiness` stage through
# HARNESS_READINESS_CMD (verify --full). Proves more than liveness:
#   1. the seeded pro user can log in through NextAuth credentials,
#   2. the session cookie resolves to that user,
#   3. an authenticated page renders (/event-types),
#   4. the shared Mailpit API answers (email flows are inspectable).
set -euo pipefail

AGENT_ID="${1:-${AGENT_ID:?Usage: agent-smoke.sh <agent-id>}}"
: "${ENV_FILE:?ENV_FILE not set — run through har env verify after har env launch ${AGENT_ID}}"
: "${FE_PORT:?FE_PORT not set — slot env not sourced; run har env launch ${AGENT_ID}}"

BASE="http://localhost:${FE_PORT}"
EMAIL="pro@example.com"
PASSWORD="pro"
JAR="$(mktemp)"
trap 'rm -f "$JAR"' EXIT

log() { echo "[agent-smoke:${AGENT_ID}] $*" >&2; }

csrf="$(curl -sf --max-time 180 -c "$JAR" -b "$JAR" "$BASE/api/auth/csrf" |
  "${NODE_BIN:-node}" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).csrfToken||""))')"
[ -n "$csrf" ] || { log "FAIL: no CSRF token from $BASE/api/auth/csrf"; exit 1; }

curl -s --max-time 180 -o /dev/null -c "$JAR" -b "$JAR" -X POST \
  "$BASE/api/auth/callback/credentials" \
  --data-urlencode "csrfToken=$csrf" \
  --data-urlencode "email=$EMAIL" \
  --data-urlencode "password=$PASSWORD" \
  --data-urlencode "callbackUrl=$BASE/event-types" \
  --data-urlencode "json=true"

session="$(curl -sf --max-time 60 -b "$JAR" "$BASE/api/auth/session")"
if ! grep -q "\"email\":\"$EMAIL\"" <<<"$session"; then
  log "FAIL: login as $EMAIL did not produce a session (got: ${session:0:200})"
  exit 1
fi
log "login OK as $EMAIL"

status="$(curl -s --max-time 300 -o /dev/null -w '%{http_code}' -b "$JAR" "$BASE/event-types")"
if [ "$status" != "200" ]; then
  log "FAIL: authenticated GET /event-types returned $status"
  exit 1
fi
log "authenticated /event-types OK"

infra_env="${HAR_HARNESS_DIR:-}/state/infra.env"
mail_port="$(sed -n 's/^\(export \)\{0,1\}AGENT_MAILPIT_WEB_PORT=//p' "$infra_env" 2>/dev/null | tr -d '"' | head -1)"
if [ -n "$mail_port" ]; then
  curl -sf --max-time 10 -o /dev/null "http://localhost:${mail_port}/api/v1/info" ||
    { log "FAIL: Mailpit API on port $mail_port unreachable"; exit 1; }
  log "Mailpit OK (http://localhost:${mail_port})"
else
  log "WARN: Mailpit port not found in $infra_env — run har env setup-infra"
fi

echo "agent-smoke: pass (login, session, /event-types, mailpit)"

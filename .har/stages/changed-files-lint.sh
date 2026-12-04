#!/usr/bin/env bash
# Quick-tier Biome check (lint + format) on files changed since the session's
# base commit. The repo-wide `yarn lint` stays in the full tier.
set -euo pipefail

AGENT_ID="${1:-${AGENT_ID:?Usage: changed-files-lint.sh <agent-id>}}"
: "${WORK_DIR:?WORK_DIR not set — run through har env verify after har env launch ${AGENT_ID}}"
cd "$WORK_DIR"

slot_file="${HAR_HARNESS_DIR:-}/slots/agent-${AGENT_ID}.json"
base=""
if [ -f "$slot_file" ]; then
  base="$("${NODE_BIN:-node}" -e 'try{process.stdout.write(require(process.argv[1]).baseCommit||"")}catch{}' "$slot_file")"
fi
base="${base:-$(git merge-base HEAD origin/main 2>/dev/null || git rev-parse HEAD)}"

mapfile -t files < <(
  { git diff --name-only --diff-filter=ACMR "$base" -- ; git ls-files --others --exclude-standard; } |
    grep -E '\.(ts|tsx|js|jsx|mjs|cjs|json|css)$' | sort -u |
    while read -r f; do [ -f "$f" ] && echo "$f"; done
)

if [ "${#files[@]}" -eq 0 ]; then
  echo "changed-files-lint: no changed source files since ${base:0:10}"
  exit 0
fi

echo "changed-files-lint: biome check on ${#files[@]} file(s) since ${base:0:10}" >&2
exec "${NPM_BIN:-yarn}" biome check --no-errors-on-unmatched --files-ignore-unknown=true "${files[@]}"

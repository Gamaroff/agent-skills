#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/grant-verify-cycles.sh. Regenerate via `npm run bundle`.
# grant-verify-cycles.sh — record an owner-granted extension of verify cycles on the
# develop-bug pipeline lock (task.361).
#
# Sibling of grant-qa-cycles.sh (story/task) and advance-pipeline-lock.sh. The develop-bug
# verify loop defaults to 5 cycles and HALTs when cycle 5 fails. When the owner grants extra
# cycles past 5, this script is the ONE writer of the grant:
#
#   1. VALIDATES <bug-dir> (directory), <k> (positive integer, no leading zero), --by <owner>
#      (non-blank granter), optional --note <text>, and optional <implementation-report>.
#   2. RECONSTRUCTS BASE:
#        - When <implementation-report> is supplied: count of distinct `### Verify Cycle {N}`
#          headings in the report (inside `## QA Iteration History` when present, else anywhere
#          in the report); refuses if BASE == 0.
#        - When <implementation-report> is omitted: existing verify_cycle_limit on the lock or
#          candidate snapshot (default 5).
#      NEW_LIMIT = BASE + K.
#   3. REFUSES BEFORE ANY RESTORE OR WRITE:
#        - candidate skill is not `develop-bug`
#        - existing verify_cycle_limit (default 5 when absent) is strictly greater than NEW_LIMIT
#          (never-lower guard; names the smallest k that extends it)
#   4. RESTORES the lock from the halt snapshot via `advance-pipeline-lock.sh --restore <bug-dir>`
#      when no live lock exists (refusing mismatched or legacy snapshots, and keeping the
#      restored lock if the jq write later fails).
#   5. WRITES atomically (mktemp + mv):
#        verify_cycle_limit  = NEW_LIMIT
#        verify_cycle_grants = (.verify_cycle_grants // []) + [{ added: k, limit: NEW_LIMIT, by: owner, at: <utc>, note? }]
#      Reads back from the written lock and prints:
#        grant-verify-cycles: BASE=<base> added=<k> verify_cycle_limit=<n> by=<owner>
#
# Usage:
#   bash .agents/skills/develop-bug/references/grant-verify-cycles.sh <bug-dir> <k> --by <owner> [--note <text>] [<implementation-report>]
#
# Exit: 0 granted; 1 refused or failed; 2 usage.
# Paths honour PIPELINE_LOCK and PIPELINE_HALT_SNAPSHOT for tests; both pass through to --restore.

set -uo pipefail

LOCK="${PIPELINE_LOCK:-.claude/state/develop-pipeline.lock}"
SNAPSHOT="${PIPELINE_HALT_SNAPSHOT:-.claude/state/develop-pipeline.last-halt.json}"
export PIPELINE_LOCK="$LOCK" PIPELINE_HALT_SNAPSHOT="$SNAPSHOT"
# bundle-dependency: shared/resources/advance-pipeline-lock.sh
ADVANCE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/advance-pipeline-lock.sh"

usage() {
  echo "Usage: grant-verify-cycles.sh <bug-dir> <k> --by <owner> [--note <text>] [<implementation-report>]   (k = positive integer, no leading zero)" >&2
  exit 2
}

count_verify_cycles() {
  local report="$1" nums
  nums=$(awk '
    /^## / { in_hist = ($0 ~ /^## QA Iteration History[[:space:]]*$/); if (in_hist) has_hist = 1; next }
    /^### Verify Cycle [0-9]+/ {
      n = $4; sub(/[^0-9].*$/, "", n); n = n + 0
      all[n] = 1
      if (in_hist) hist[n] = 1
    }
    END {
      if (has_hist) { for (k in hist) print k } else { for (k in all) print k }
    }
  ' "$report" | sort -n) || return 1
  if [ -z "$nums" ]; then
    echo 0
  else
    printf '%s\n' "$nums" | wc -l | tr -d ' '
  fi
}

OWNER=""
NOTE=""
HAS_NOTE=0
POS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --by)
      [ $# -ge 2 ] || usage
      OWNER="$2"; shift 2 ;;
    --by=*)
      OWNER="${1#--by=}"; shift ;;
    --note)
      [ $# -ge 2 ] || usage
      NOTE="$2"; HAS_NOTE=1; shift 2 ;;
    --note=*)
      NOTE="${1#--note=}"; HAS_NOTE=1; shift ;;
    -h|--help)
      usage ;;
    --*)
      echo "grant-verify-cycles: unknown option '$1'" >&2
      usage ;;
    *)
      POS+=("$1"); shift ;;
  esac
done

[ "${#POS[@]}" -ge 2 ] && [ "${#POS[@]}" -le 3 ] || usage
BUG_DIR="${POS[0]}"
K="${POS[1]}"
REPORT="${POS[2]:-}"

[ -d "$BUG_DIR" ] || usage
BUG_DIR="${BUG_DIR%/}"
case "$K" in
  ''|*[!0-9]*|0*) usage ;;
esac
[ "$K" -ge 1 ] 2>/dev/null || usage

OWNER=$(printf '%s' "$OWNER" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//')
if [ -z "$OWNER" ]; then
  echo "grant-verify-cycles: --by <owner> is required and cannot be blank" >&2
  usage
fi

if [ -n "$REPORT" ] && [ ! -f "$REPORT" ]; then
  echo "grant-verify-cycles: implementation report '$REPORT' not found" >&2
  exit 1
fi
if ! command -v jq >/dev/null 2>&1; then
  echo "grant-verify-cycles: jq not found — the grant cannot be recorded" >&2
  exit 1
fi
if [ ! -f "$ADVANCE" ]; then
  echo "grant-verify-cycles: advance-pipeline-lock.sh not found beside this script ($ADVANCE) — re-bundle the skill" >&2
  exit 1
fi

# 1. Inspect the target (live lock, else the candidate --restore would choose) BEFORE any
#    restore or write, so every refusal consumes nothing.
read_limit() { # $1 = json file → integer limit >= 1 (no leading zero), 5 (default) when absent/invalid
  local raw
  raw=$(jq -r '.verify_cycle_limit // empty' "$1" 2>/dev/null)
  case "$raw" in
    ''|null) echo 5 ;;
    *[!0-9]*|0*) echo "grant-verify-cycles: verify_cycle_limit in $1 is not a valid positive integer ('$raw') — treating as 5" >&2; echo 5 ;;
    *) echo "$raw" ;;
  esac
}

TARGET=""
if [ -f "$LOCK" ]; then
  TARGET="$LOCK"
elif CHOSEN=$(bash "$ADVANCE" --restore --which "$BUG_DIR" 2>/dev/null) && [ -n "$CHOSEN" ] && [ -f "$CHOSEN" ]; then
  TARGET="$CHOSEN"
fi

EXISTING=5
if [ -n "$TARGET" ]; then
  if jq -e 'type == "object"' "$TARGET" >/dev/null 2>&1; then
    CAND_SKILL=$(jq -r '.skill // empty' "$TARGET" 2>/dev/null)
    if [ "$CAND_SKILL" != "develop-bug" ]; then
      echo "grant-verify-cycles: '$TARGET' is for skill '${CAND_SKILL:-unknown}', not develop-bug — use grant-qa-cycles.sh for story/task runs" >&2
      exit 1
    fi
    EXISTING=$(read_limit "$TARGET")
  fi
fi

# 2. Reconstruct BASE.
if [ -n "$REPORT" ]; then
  BASE=$(count_verify_cycles "$REPORT" 2>/dev/null) || { echo "grant-verify-cycles: could not read '$REPORT'" >&2; exit 1; }
  case "$BASE" in ''|*[!0-9]*) BASE=0 ;; esac
  if [ "$BASE" -eq 0 ]; then
    echo "grant-verify-cycles: nothing to grant against — no ### Verify Cycle {N} entries in '$REPORT'" >&2
    exit 1
  fi
else
  BASE="$EXISTING"
fi

NEW_LIMIT=$((BASE + K))

# 3. Never-lower guard BEFORE restore.
if [ "$EXISTING" -gt "$NEW_LIMIT" ]; then
  echo "grant-verify-cycles: the run already carries verify_cycle_limit=$EXISTING, higher than $BASE + $K = $NEW_LIMIT — refusing to lower the limit (k must be at least $((EXISTING - BASE + 1)) to extend it; no grant is needed to run cycles up to $EXISTING)" >&2
  exit 1
fi

# 4. Restore the lock from the halt snapshot when no live lock exists.
RESTORED=""
if [ ! -f "$LOCK" ]; then
  if ! RESTORE_OUT=$(bash "$ADVANCE" --restore "$BUG_DIR" 2>&1); then
    printf '%s\n' "$RESTORE_OUT" | sed 's/^advance-pipeline-lock:/grant-verify-cycles:/' >&2
    exit 1
  fi
  RESTORED=$(printf '%s\n' "$RESTORE_OUT" | sed -nE 's/^advance-pipeline-lock: lock restored from (.*) at step .*/\1/p')
  [ -n "$RESTORED" ] || RESTORED="$SNAPSHOT"
fi

if ! jq -e 'type == "object"' "$LOCK" >/dev/null 2>&1; then
  echo "grant-verify-cycles: lock is not a JSON object — refusing to write" >&2
  exit 1
fi
LOCK_SKILL=$(jq -r '.skill // empty' "$LOCK" 2>/dev/null)
if [ "$LOCK_SKILL" != "develop-bug" ]; then
  echo "grant-verify-cycles: lock at '$LOCK' is for skill '${LOCK_SKILL:-unknown}', not develop-bug — refusing to write" >&2
  exit 1
fi

# 5. Atomic write (mktemp + mv).
undo_restore() { [ -n "$RESTORED" ] && echo "grant-verify-cycles: lock restored from $RESTORED is kept (its snapshot was consumed); the grant was not written" >&2; return 0; }
TMP=$(mktemp "$(dirname "$LOCK")/.grant-verify-cycles.XXXXXX") || { undo_restore; exit 1; }
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
if ! jq --argjson k "$K" --argjson limit "$NEW_LIMIT" --arg by "$OWNER" --arg now "$NOW" \
        --argjson has_note "$HAS_NOTE" --arg note "$NOTE" '
       .verify_cycle_limit = $limit
       | .verify_cycle_grants = ((.verify_cycle_grants // []) + [
           ({ added: $k, limit: $limit, by: $by, at: $now } + (if $has_note == 1 then { note: $note } else {} end))
         ])' "$LOCK" > "$TMP"; then
  rm -f "$TMP"
  undo_restore
  echo "grant-verify-cycles: jq write failed" >&2
  exit 1
fi
if ! mv "$TMP" "$LOCK"; then
  rm -f "$TMP"
  undo_restore
  exit 1
fi
[ -n "$RESTORED" ] && echo "grant-verify-cycles: lock restored from $RESTORED" >&2
WRITTEN=$(jq -r '.verify_cycle_limit' "$LOCK")
WRITTEN_BY=$(jq -r '.verify_cycle_grants[-1].by' "$LOCK")
echo "grant-verify-cycles: BASE=$BASE added=$K verify_cycle_limit=$WRITTEN by=$WRITTEN_BY"
exit 0

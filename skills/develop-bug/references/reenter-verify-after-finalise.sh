#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/reenter-verify-after-finalise.sh. Regenerate via `npm run bundle`.
# reenter-verify-after-finalise.sh — re-enter the develop-bug verify loop after a
# /finalise --bug DoD-gaps HALT that was fixed by changing code (task.361).
#
# Sibling of reenter-qa-after-finalise.sh (which stays story/task-only) and
# grant-verify-cycles.sh. A /finalise --bug run that finds Definition of Done gaps HALTs
# develop-bug at Step 7 and leaves a halt snapshot with halt_step 7. When the gaps are closed
# by a CODE change, resuming at Step 7 would accept a head no verify cycle has read, and
# `advance-pipeline-lock.sh 5` is monotonic (cannot move backward). This script is the ONE
# writer that may lower current_step from 7 to 5 for develop-bug:
#
#   1. REFUSES — every check runs before any restore/write, so a refusal consumes nothing:
#        lock-present         a live lock exists; this re-entry starts from a halt snapshot
#        no-snapshot          `advance-pipeline-lock.sh --restore --which <bug-dir>` chose no
#                             candidate (none on disk, another work item, or legacy)
#        not-a-bug-pipeline   the candidate's skill is not `develop-bug`
#        not-a-finalise-halt  the candidate's halt_step is not 7
#        no-dod               no `{bug-prefix}.dod.{N}.*.md` beside the bug
#        dod-not-gaps         the newest bug DoD file does not carry `**Final Status:** ❌ GAPS`
#        git-unreadable       git status failed — the tree cannot be read
#        uncommitted-fix      a tracked change outside <bug-dir> and .claude/state is uncommitted
#        no-code-moved        no committed non-docs change outside <bug-dir> since the commit
#                             that last touched the newest DoD file (classified against
#                             ci.docsOnly.patterns via ci-tree-equivalence.js)
#      The reasons are printed as `reenter-verify: refused (<reason>) — …`.
#   2. MEASURES code movement as committed history since the newest DoD file's last commit
#      (`git log -1 --format=%H -- "$DOD"`). If the DoD file has no commit on this branch,
#      fails closed toward code movement (allows re-entry). Paths outside <bug-dir> and
#      .claude/state are classified against ci.docsOnly.patterns at HEAD via
#      ci-tree-equivalence.js; any classification error fails closed toward code movement.
#      Untracked files outside <bug-dir> are named rather than counted or refused.
#   3. RESTORES through `advance-pipeline-lock.sh --restore --allow-dod-gaps <bug-dir>` and
#      atomically writes (mktemp + mv):
#        current_step = 5,
#        verify_cycle_limit = max(existing verify_cycle_limit // 5, base + 2),
#        verify_reentry = {from_step: 7, reason: "dod-gaps-code-fix", at, dod_file, dod_head, report_entries}.
#      Base is the number of distinct `### Verify Cycle {N}` headings in the implementation report.
#
# Usage:
#   bash .agents/skills/develop-bug/references/reenter-verify-after-finalise.sh <bug-dir> <implementation-report>
#
# Run from the repository root.
# Exit: 0 re-entered; 1 refused or failed (the reason on stderr); 2 usage.
# Paths honour PIPELINE_LOCK and PIPELINE_HALT_SNAPSHOT for tests; both pass through to --restore.

set -uo pipefail

LOCK="${PIPELINE_LOCK:-.claude/state/develop-pipeline.lock}"
SNAPSHOT="${PIPELINE_HALT_SNAPSHOT:-.claude/state/develop-pipeline.last-halt.json}"
export PIPELINE_LOCK="$LOCK" PIPELINE_HALT_SNAPSHOT="$SNAPSHOT"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# bundle-dependency: shared/resources/advance-pipeline-lock.sh
ADVANCE="$HERE/advance-pipeline-lock.sh"
# bundle-dependency: shared/resources/ci-tree-equivalence.js
TREE_EQ="$HERE/ci-tree-equivalence.js"

usage() {
  echo "Usage: reenter-verify-after-finalise.sh <bug-dir> <implementation-report>   (run from the repository root)" >&2
  exit 2
}
refuse() { # $1 = reason, $2 = detail
  echo "reenter-verify: refused ($1) — $2" >&2
  exit 1
}

# Find the newest `{bug-prefix}.dod.{N}.*.md` for this bug. When the bug is co-located inside a
# parent story or task directory (its prefix contains `.bug.`), match ONLY that bug prefix so the
# parent story/task's DoD is never read as the bug's verdict. For a general bug directory, fall
# back to advance-pipeline-lock.sh --newest-dod when the prefix yields no direct hit.
newest_bug_dod() {
  local dir="${1%/}" prefix="$2" found=""
  if [ -n "$prefix" ]; then
    found=$(find "$dir" -maxdepth 1 -type f -name "${prefix}.dod.*.md" 2>/dev/null \
      | sed -nE 's/^(.*\.dod\.)([0-9]+)(\..*)$/\2 \1\2\3/p' | sort -n | tail -1 | cut -d' ' -f2-)
    if [ -n "$found" ]; then
      printf '%s\n' "$found"
      return 0
    fi
    case "$prefix" in
      *.bug.*) return 1 ;;
    esac
  fi
  bash "$ADVANCE" --newest-dod "$dir" 2>/dev/null
}

# Count distinct `### Verify Cycle {N}` headings inside `## QA Iteration History` when present,
# falling back to anywhere in the report. Strips non-digits and normalises to base 10.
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

BUG_DIR="${1:-}"
REPORT="${2:-}"
[ $# -le 2 ] || usage
[ -n "$BUG_DIR" ] && [ -d "$BUG_DIR" ] || usage
BUG_DIR="${BUG_DIR%/}"
[ -n "$REPORT" ] || usage
if [ ! -f "$REPORT" ]; then
  echo "reenter-verify: implementation report '$REPORT' not found" >&2
  usage
fi
command -v jq >/dev/null 2>&1 || { echo "reenter-verify: jq not found — the re-entry cannot be recorded" >&2; exit 1; }
command -v git >/dev/null 2>&1 || { echo "reenter-verify: git not found — code movement cannot be measured" >&2; exit 1; }
for f in "$ADVANCE" "$TREE_EQ"; do
  [ -f "$f" ] || { echo "reenter-verify: $(basename "$f") not found beside this script ($f) — re-bundle the skill" >&2; exit 1; }
done
PREFIX=$(git -C "$BUG_DIR" rev-parse --show-prefix 2>/dev/null) || { echo "reenter-verify: '$BUG_DIR' is not inside a git work tree" >&2; usage; }
[ -n "$PREFIX" ] || { echo "reenter-verify: '$BUG_DIR' is the repository root — its own files cannot be told from the code" >&2; usage; }
BUG_TOP=$(git -C "$BUG_DIR" rev-parse --show-toplevel 2>/dev/null)
CWD_TOP=$(git rev-parse --show-toplevel 2>/dev/null) || CWD_TOP=""
CWD_PREFIX=$(git rev-parse --show-prefix 2>/dev/null) || CWD_PREFIX="?"
[ -n "$CWD_TOP" ] && [ "$CWD_TOP" = "$BUG_TOP" ] && [ -z "$CWD_PREFIX" ] \
  || { echo "reenter-verify: run from the root of the repository that holds '$BUG_DIR' ($BUG_TOP), not '$PWD'" >&2; usage; }

# ── 1. Refusals — every one before any write ─────────────────────────────────
if [ -f "$LOCK" ]; then
  LIVE_STEP=$(jq -r '.current_step // empty | tostring' "$LOCK" 2>/dev/null)
  LIVE_PREFIX=$(jq -r '.task_or_story_id // empty' "$LOCK" 2>/dev/null)
  LIVE_DOD=$(newest_bug_dod "$BUG_DIR" "$LIVE_PREFIX" 2>/dev/null) || LIVE_DOD=""
  if [ "$LIVE_STEP" = "7" ] && [ -n "$LIVE_DOD" ] && [ -f "$LIVE_DOD" ] && grep -q '^\*\*Final Status:\*\* ❌ GAPS' "$LIVE_DOD"; then
    refuse lock-present "a live lock at step 7 exists at '$LOCK' over a DoD that reads ❌ GAPS. If a CODE change closed the gaps, that lock sits over a head no verify cycle has read: run advance-pipeline-lock.sh --halt --reason dod-gaps-code-fix --step 7 '$BUG_DIR' to turn it into a halt snapshot, then run this script again. Never resume at step 7 over code no verify cycle has read. If the fix is document-only, the lock is right: continue the run."
  fi
  refuse lock-present "a live lock exists at '$LOCK'; this re-entry starts from a halt snapshot, and a live lock means the run is already resumed"
fi

WHICH_ERR=$(mktemp) || exit 1
CAND=$(bash "$ADVANCE" --restore --which "$BUG_DIR" 2>"$WHICH_ERR"); rc=$?
WHY=$(cat "$WHICH_ERR"); rm -f "$WHICH_ERR"
if [ "$rc" -ne 0 ] || [ -z "$CAND" ] || [ ! -f "$CAND" ]; then
  [ -n "$WHY" ] && printf '%s\n' "$WHY" | sed 's/^advance-pipeline-lock:/reenter-verify:/' >&2
  refuse no-snapshot "no halt snapshot for '$BUG_DIR' to re-enter from"
fi

SKILL=$(jq -r '.skill // empty' "$CAND" 2>/dev/null)
[ "$SKILL" = "develop-bug" ] || refuse not-a-bug-pipeline "the snapshot '$CAND' records skill '${SKILL:-unknown}', not develop-bug — use reenter-qa-after-finalise.sh for story/task runs"

# halt_step may be a string when written with `jq --arg` — compare as text.
HALT_STEP=$(jq -r '.halt_step // empty | tostring' "$CAND" 2>/dev/null)
[ "$HALT_STEP" = "7" ] || refuse not-a-finalise-halt "the snapshot '$CAND' records halt_step '${HALT_STEP:-none}', not 7 — resume it with advance-pipeline-lock.sh --restore"

BUG_PREFIX=$(jq -r '.task_or_story_id // empty' "$CAND" 2>/dev/null)
DOD=$(newest_bug_dod "$BUG_DIR" "$BUG_PREFIX" 2>/dev/null) || DOD=""
[ -n "$DOD" ] && [ -f "$DOD" ] || refuse no-dod "no {bug-prefix}.dod.{N}.*.md for '${BUG_PREFIX:-$BUG_DIR}' in '$BUG_DIR' — a step-7 halt with no DoD file is not a DoD-gaps halt"
grep -q '^\*\*Final Status:\*\* ❌ GAPS' "$DOD" || refuse dod-not-gaps "the newest DoD file '$DOD' does not carry **Final Status:** ❌ GAPS"

# ── 2. Movement, measured as committed history since the newest DoD commit ───
DIRTY=$(git status --porcelain --untracked-files=no -- . ":(exclude)$BUG_DIR" ":(exclude).claude/state") \
  || refuse git-unreadable "git status failed in '$PWD' — the tree cannot be read, so a re-entry cannot be judged; repair the repository and run this script again (do NOT resume at step 7)"
[ -z "$DIRTY" ] || refuse uncommitted-fix "uncommitted changes outside '$BUG_DIR' — commit the fix, then re-run this script (the re-entered verify loop reads committed history; do NOT resume at step 7 over them): $(printf '%s' "$DIRTY" | tr '\n' ' ')"
UNTRACKED=$(git ls-files --others --exclude-standard -- . ":(exclude)$BUG_DIR" ":(exclude).claude/state" 2>/dev/null)

DOD_HEAD=$(git log -1 --format=%H -- "$DOD" 2>/dev/null) || DOD_HEAD=""
HEAD_OK=0
if [ -z "$DOD_HEAD" ]; then
  MOVED=1; WHY_MOVED="the newest DoD file '$DOD' has no commit history on this branch — counting as code moved"
elif ! { printf '%s' "$DOD_HEAD" | grep -qE '^[0-9a-f]{40}$' \
         && git cat-file -e "${DOD_HEAD}^{commit}" 2>/dev/null \
         && git merge-base --is-ancestor "$DOD_HEAD" HEAD 2>/dev/null; }; then
  MOVED=1; WHY_MOVED="the DoD commit '$DOD_HEAD' is not a 40-hex commit on this branch"
else
  HEAD_OK=1
  MOVED=$(git rev-list --count "$DOD_HEAD"..HEAD -- . ":(exclude)$BUG_DIR" ":(exclude).claude/state" 2>/dev/null || echo 1)
  WHY_MOVED="$MOVED commit(s) outside '$BUG_DIR' since DoD commit ${DOD_HEAD:0:12}"
fi

DOCS_ONLY=0; DOCS_NOTE=""
if [ "$HEAD_OK" -eq 1 ] && [ "$MOVED" -gt 0 ] 2>/dev/null; then
  CLASS_ERR=$(mktemp) || exit 1
  if ! command -v node >/dev/null 2>&1; then
    CLASS=""; echo "node not found" > "$CLASS_ERR"
  else
    CLASS=$(node -e '
      const [engine, baseHead, prefix] = process.argv.slice(1);
      const { execFileSync } = require("child_process");
      const E = require(engine);
      const exec = (cmd, args, opts) => execFileSync(cmd, args, opts);
      const root = process.cwd();
      const head = execFileSync("git", ["rev-parse", "--verify", "HEAD^{commit}"], { encoding: "utf8" }).trim();
      const cfg = E.readConfigAtCommit(exec, root, head);
      const names = E.diffNames(exec, root, baseHead, head);
      if (!Array.isArray(names)) throw new Error("the diff " + baseHead.slice(0, 12) + "..HEAD could not be computed");
      const outside = names.filter((f) => !f.startsWith(prefix) && !f.startsWith(".claude/state/"));
      const code = cfg.enabled === false ? outside : outside.filter((f) => !E.isDocsPath(f, cfg.patterns));
      process.stdout.write(JSON.stringify({ enabled: cfg.enabled !== false, code, docs: outside.filter((f) => !code.includes(f)) }));
    ' "$TREE_EQ" "$DOD_HEAD" "$PREFIX" 2>"$CLASS_ERR") || CLASS=""
  fi
  if [ -n "$CLASS" ] && printf '%s' "$CLASS" | jq -e '.code | type == "array"' >/dev/null 2>&1; then
    if [ "$(printf '%s' "$CLASS" | jq '.code | length')" -eq 0 ]; then
      DOCS_ONLY=1
      DOCS_NOTE=$(printf '%s' "$CLASS" | jq -r '.docs | if length == 0 then "no net change" else (.[0:5] | join(", ")) + (if length > 5 then ", … \(length) in all" else "" end) end')
    else
      WHY_MOVED="$WHY_MOVED; not documentation under ci.docsOnly$(printf '%s' "$CLASS" | jq -r 'if .enabled then "" else " (the rule is disabled — every path counts)" end'): $(printf '%s' "$CLASS" | jq -r '.code | (.[0:5] | join(", ")) + (if length > 5 then ", … \(length) in all" else "" end)')"
    fi
  else
    WHY_MOVED="$WHY_MOVED; the changed paths could not be classified ($(head -c 300 "$CLASS_ERR" | tr '\n' ' ' | sed 's/[[:space:]]*$//')) — counted as code"
  fi
  rm -f "$CLASS_ERR"
fi

UNTRACKED_LIST=""
[ -z "$UNTRACKED" ] || UNTRACKED_LIST="$(printf '%s' "$UNTRACKED" | tr '\n' ' ')"
STEP7_ROUTE="resume at step 7 with advance-pipeline-lock.sh --restore --allow-dod-gaps '$BUG_DIR' and re-run /finalise --bug"
no_code_moved() { # $1 = what was measured
  if [ -z "$UNTRACKED_LIST" ]; then
    refuse no-code-moved "$1 — a document-only fix; $STEP7_ROUTE."
  fi
  refuse no-code-moved "$1 — a document-only fix, unless one of these untracked files outside '$BUG_DIR' is part of the fix (no verify cycle reads them): $UNTRACKED_LIST. If one is, commit it and run this script again — nothing was consumed. Otherwise $STEP7_ROUTE."
}
[ "$DOCS_ONLY" -eq 0 ] || no_code_moved "only documentation changed outside '$BUG_DIR' since DoD commit ${DOD_HEAD:0:12} (ci.docsOnly.patterns: $DOCS_NOTE)"
[ "$MOVED" -gt 0 ] 2>/dev/null || no_code_moved "nothing outside '$BUG_DIR' was committed since DoD commit ${DOD_HEAD:0:12}"
[ -z "$UNTRACKED_LIST" ] || echo "reenter-verify: Untracked files outside '$BUG_DIR' (not read by any verify cycle — if one is part of the fix, commit it and run this script again): $UNTRACKED_LIST" >&2

# ── 3. Reconstruct base verify cycle count from implementation report ────────
BASE=$(count_verify_cycles "$REPORT" 2>/dev/null) || BASE=0
case "$BASE" in ''|*[!0-9]*) BASE=0 ;; esac

# ── 4. Restore, then lower — one atomic write ────────────────────────────────
if ! RESTORE_OUT=$(bash "$ADVANCE" --restore --allow-dod-gaps "$BUG_DIR" 2>&1); then
  printf '%s\n' "$RESTORE_OUT" | sed 's/^advance-pipeline-lock:/reenter-verify:/' >&2
  exit 1
fi
printf '%s\n' "$RESTORE_OUT" | grep -q 'lock restored from' \
  || refuse lock-present "a lock appeared at '$LOCK' before the restore ran — it is not this re-entry's; nothing written"
keep_restored() { echo "reenter-verify: the lock restored at step 7 is kept (its snapshot was consumed); the re-entry was NOT written — the run resumes at step 7" >&2; }
if ! jq -e 'type == "object"' "$LOCK" >/dev/null 2>&1; then
  echo "reenter-verify: the restored lock is not a JSON object — refusing to write" >&2
  exit 1
fi
TMP=$(mktemp "$(dirname "$LOCK")/.reenter-verify.XXXXXX") || { keep_restored; exit 1; }
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
DOD_BASE=$(basename "$DOD")
if ! jq --argjson base "$BASE" --arg now "$NOW" --arg dod_file "$DOD_BASE" --arg dod_head "$DOD_HEAD" '
       .current_step = 5
       | .verify_cycle_limit = ([((.verify_cycle_limit // 5) | tonumber? // 5), ($base + 2)] | max)
       | .verify_reentry = {from_step: 7, reason: "dod-gaps-code-fix", at: $now, dod_file: $dod_file, dod_head: $dod_head, report_entries: $base}' \
     "$LOCK" > "$TMP"; then
  rm -f "$TMP"
  keep_restored
  echo "reenter-verify: jq write failed" >&2
  exit 1
fi
if ! mv "$TMP" "$LOCK"; then
  rm -f "$TMP"
  keep_restored
  exit 1
fi
echo "reenter-verify: $WHY_MOVED" >&2
echo "reenter-verify: re-entered verify loop at step 5 — verify_cycle_limit=$(jq -r '.verify_cycle_limit' "$LOCK") (base $BASE), dod_file=$DOD_BASE, dod_head=${DOD_HEAD:-none}"
exit 0

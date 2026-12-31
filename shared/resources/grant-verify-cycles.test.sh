#!/usr/bin/env bash
# grant-verify-cycles.test.sh — regression tests for grant-verify-cycles.sh (task.361)
#
# Usage: bash shared/resources/grant-verify-cycles.test.sh

PASS=0
FAIL=0
# shellcheck source=undefined-command-guard.sh
. "$(dirname "$0")/undefined-command-guard.sh"
SCRIPT="$(cd "$(dirname "$0")" && pwd)/grant-verify-cycles.sh"

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; echo "        $2"; FAIL=$((FAIL + 1)); }

T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
BUG_DIR=docs/bugs/bug.199.example

mkcase() {
  R="$T/$1"; L="$R/.claude/state/lock.json"; S="$R/.claude/state/last-halt.json"
  mkdir -p "$R/$BUG_DIR" "$R/.claude/state"
  REPORT="$R/$BUG_DIR/bug.199.implementation.1.initial.md"
  printf '# report\n\n## QA Iteration History\n\n### Verify Cycle 1 — 2026-12-08\n### Verify Cycle 2 — 2026-12-08\n### Verify Cycle 3 — 2026-12-08\n### Verify Cycle 4 — 2026-12-08\n### Verify Cycle 5 — 2026-12-08\n' > "$REPORT"
  printf '{"skill":"develop-bug","current_step":5,"task_or_story_id":"bug.199","task_or_story_directory":"%s","branch":"bugfix/bug.199.example","halted_at":"2026-12-08T00:00:00Z","halt_reason":"verify-loop-limit","halt_step":"5"}\n' "$BUG_DIR" > "$S"
}

run_grant() {
  (cd "$R" && PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" bash "$SCRIPT" "$@")
}

leftovers() { find "$R/.claude/state" -name '.grant-verify-cycles.*' -o -name '.advance-pipeline-lock.*' 2>/dev/null | grep -c . ; }

echo "grant-verify-cycles.sh"

# ── Default limit 5 when no grant exists ─────────────────────────────────────
mkcase default-limit
cp "$S" "$L"; rm -f "$S"
LIMIT=$(jq -r '.verify_cycle_limit // 5' "$L")
if [ "$LIMIT" = "5" ] && [ "$(jq -r '.verify_cycle_grants // [] | length' "$L")" = "0" ]; then
  pass "no grant present → verify_cycle_limit defaults to 5"
else
  fail "default limit" "LIMIT=$LIMIT"
fi

# ── Grant +2 cycles from halt snapshot (restores lock, writes limit 7 & grant) ─
mkcase grant-from-snapshot
out=$(run_grant "$BUG_DIR" 2 --by "Lorien Gamaroff" --note "extra repro needed" "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 0 ] \
   && [ -f "$L" ] \
   && [ ! -f "$S" ] \
   && [ "$(jq -r '.current_step' "$L")" = "5" ] \
   && [ "$(jq -r '.verify_cycle_limit' "$L")" = "7" ] \
   && [ "$(jq -r '.verify_cycle_grants | length' "$L")" = "1" ] \
   && [ "$(jq -r '.verify_cycle_grants[0].added' "$L")" = "2" ] \
   && [ "$(jq -r '.verify_cycle_grants[0].limit' "$L")" = "7" ] \
   && [ "$(jq -r '.verify_cycle_grants[0].by' "$L")" = "Lorien Gamaroff" ] \
   && [ "$(jq -r '.verify_cycle_grants[0].note' "$L")" = "extra repro needed" ] \
   && printf '%s' "$out" | grep -q "grant-verify-cycles: BASE=5 added=2 verify_cycle_limit=7 by=Lorien Gamaroff" \
   && [ "$(leftovers)" -eq 0 ]; then
  pass "grant +2 from halt snapshot → restores lock, limit 5 → 7, granter & note recorded"
else
  fail "grant from snapshot" "rc=$rc out=$out lock=$(cat "$L" 2>/dev/null)"
fi

# ── Chained second grant (+1 → 8) preserves prior grant entry ────────────────
printf '### Verify Cycle 6 — 2026-12-08 (owner-granted by Lorien Gamaroff)\n### Verify Cycle 7 — 2026-12-08 (owner-granted by Lorien Gamaroff)\n' >> "$REPORT"
out=$(run_grant "$BUG_DIR" 1 --by "Alice" "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 0 ] \
   && [ "$(jq -r '.verify_cycle_limit' "$L")" = "8" ] \
   && [ "$(jq -r '.verify_cycle_grants | length' "$L")" = "2" ] \
   && [ "$(jq -r '.verify_cycle_grants[0].by' "$L")" = "Lorien Gamaroff" ] \
   && [ "$(jq -r '.verify_cycle_grants[1].by' "$L")" = "Alice" ] \
   && [ "$(jq -r '.verify_cycle_grants[1].limit' "$L")" = "8" ] \
   && [ "$(jq -r '.verify_cycle_grants[1] | has("note")' "$L")" = "false" ]; then
  pass "chained second grant (+1 → 8) appends entry and preserves first grant"
else
  fail "chained grant" "rc=$rc out=$out lock=$(cat "$L" 2>/dev/null)"
fi

# ── Grant with report omitted uses existing verify_cycle_limit (default 5) ───
mkcase no-report
out=$(run_grant "$BUG_DIR" 3 --by "Bob" 2>&1); rc=$?
if [ "$rc" -eq 0 ] \
   && [ "$(jq -r '.verify_cycle_limit' "$L")" = "8" ] \
   && printf '%s' "$out" | grep -q "grant-verify-cycles: BASE=5 added=3 verify_cycle_limit=8 by=Bob"; then
  pass "grant with report omitted uses existing limit (5) → 8"
else
  fail "grant without report" "rc=$rc out=$out"
fi

# ── Never-lower guard refuses before restore (snapshot untouched) ────────────
mkcase never-lower
jq '.verify_cycle_limit = 9' "$S" > "$S.n" && mv "$S.n" "$S"
snap_before=$(cat "$S")
err=$(run_grant "$BUG_DIR" 2 --by "Alice" "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 1 ] \
   && [ ! -f "$L" ] \
   && [ "$(cat "$S")" = "$snap_before" ] \
   && printf '%s' "$err" | grep -q "refusing to lower the limit" \
   && printf '%s' "$err" | grep -q "at least 5"; then
  pass "never-lower guard refuses (9 > 5+2=7) before restore, snapshot untouched"
else
  fail "never-lower guard" "rc=$rc err=$err"
fi

# ── Refuses empty/missing --by (exit 2) ──────────────────────────────────────
mkcase missing-by
err=$(run_grant "$BUG_DIR" 2 "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 2 ] && [ ! -f "$L" ] && printf '%s' "$err" | grep -q -- "--by <owner> is required"; then
  pass "missing --by → exit 2, nothing written"
else
  fail "missing --by" "rc=$rc err=$err"
fi

err=$(run_grant "$BUG_DIR" 2 --by "   " "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 2 ] && [ ! -f "$L" ] && printf '%s' "$err" | grep -q -- "--by <owner> is required"; then
  pass "whitespace-only --by → exit 2, nothing written"
else
  fail "blank --by" "rc=$rc err=$err"
fi

# ── Refuses non-develop-bug snapshot before restore ──────────────────────────
mkcase non-bug
jq '.skill = "develop-story"' "$S" > "$S.n" && mv "$S.n" "$S"
snap_before=$(cat "$S")
err=$(run_grant "$BUG_DIR" 2 --by "Alice" "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 1 ] && [ ! -f "$L" ] && [ "$(cat "$S")" = "$snap_before" ] && printf '%s' "$err" | grep -q "not develop-bug"; then
  pass "non-develop-bug snapshot → refused before restore, snapshot untouched"
else
  fail "non-bug refusal" "rc=$rc err=$err"
fi

# ── Refuses octal/non-positive k (exit 2) ────────────────────────────────────
mkcase bad-k
(run_grant "$BUG_DIR" 02 --by "Alice" >/dev/null 2>&1); rc1=$?
(run_grant "$BUG_DIR" 0 --by "Alice" >/dev/null 2>&1); rc2=$?
if [ "$rc1" -eq 2 ] && [ "$rc2" -eq 2 ] && [ ! -f "$L" ]; then
  pass "leading-zero (02) and zero (0) k → exit 2"
else
  fail "bad k" "rc1=$rc1 rc2=$rc2"
fi

# ── Refuses report with zero Verify Cycle entries ────────────────────────────
mkcase zero-cycles
printf '# report\n\nNo cycles yet.\n' > "$REPORT"
err=$(run_grant "$BUG_DIR" 2 --by "Alice" "$BUG_DIR/bug.199.implementation.1.initial.md" 2>&1); rc=$?
if [ "$rc" -eq 1 ] && [ ! -f "$L" ] && printf '%s' "$err" | grep -q "nothing to grant against"; then
  pass "report with 0 Verify Cycle entries → refused before restore"
else
  fail "zero cycles" "rc=$rc err=$err"
fi

undefined_commands_check || FAIL=$((FAIL + 1))
echo ""
echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]

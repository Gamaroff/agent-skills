#!/usr/bin/env bash
# reenter-verify-after-finalise.test.sh — regression tests for reenter-verify-after-finalise.sh (task.361)
#
# Usage: bash shared/resources/reenter-verify-after-finalise.test.sh

PASS=0
FAIL=0
# shellcheck source=undefined-command-guard.sh
. "$(dirname "$0")/undefined-command-guard.sh"
SCRIPT="$(cd "$(dirname "$0")" && pwd)/reenter-verify-after-finalise.sh"

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; echo "        $2"; FAIL=$((FAIL + 1)); }

T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
BUG_DIR=docs/bugs/bug.199.example

mkrepo() {
  R="$T/$1"; L="$R/.claude/state/lock.json"; S="$R/.claude/state/last-halt.json"
  mkdir -p "$R/$BUG_DIR" "$R/src" "$R/docs" "$R/.claude/state"
  git -C "$R" init -q
  git -C "$R" config user.email t@t; git -C "$R" config user.name t; git -C "$R" config commit.gpgsign false
  printf '.claude/\n' > "$R/.gitignore"
  printf 'ci:\n  docsOnly:\n    patterns:\n      - "docs/**"\n      - "CHANGELOG.md"\n' > "$R/skills-config.yaml"
  echo one > "$R/src/code.sh"
  echo "# bug" > "$R/$BUG_DIR/bug.199.example.md"
  printf '# report\n\n## QA Iteration History\n\n### Verify Cycle 1 — 2026-12-08\n### Verify Cycle 2 — 2026-12-08\n' > "$R/$BUG_DIR/bug.199.implementation.1.initial.md"
  git -C "$R" add -A; git -C "$R" commit -qm "initial fix"
  printf '# DoD\n\n## Verification Complete\n\n**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED\n' > "$R/$BUG_DIR/bug.199.dod.1.example.md"
  git -C "$R" add -A; git -C "$R" commit -qm "dod 1 gaps"
  printf '{"skill":"develop-bug","current_step":7,"task_or_story_id":"bug.199","task_or_story_directory":"%s","branch":"bugfix/bug.199.example","halted_at":"2026-12-08T00:00:00Z","halt_reason":"finalise DoD gaps","halt_step":"7"}\n' "$BUG_DIR" > "$S"
}

codefix() {
  echo two > "$R/src/code.sh"; git -C "$R" commit -qam "code fix after dod gaps"
}

run() {
  (cd "$R" && PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" bash "$SCRIPT" "${2:-$BUG_DIR}" "${1:-$BUG_DIR/bug.199.implementation.1.initial.md}")
}

leftovers() { find "$R/.claude/state" -name '.reenter-verify.*' -o -name '.advance-pipeline-lock.*' 2>/dev/null | grep -c . ; }

expect_refusal() {
  local name="$1" reason="$2" snap_before err rc
  snap_before=$([ -f "$S" ] && cat "$S")
  err=$(run 2>&1 >/dev/null); rc=$?
  if [ "$rc" -ne 1 ]; then fail "$name" "rc=$rc (want 1) err=$err"; return; fi
  if ! printf '%s' "$err" | grep -q "refused ($reason)"; then fail "$name" "reason not named ($reason): $err"; return; fi
  if [ -n "$snap_before" ] && [ "$(cat "$S" 2>/dev/null)" != "$snap_before" ]; then fail "$name" "snapshot consumed or changed by refusal"; return; fi
  if [ "$reason" != lock-present ] && [ -f "$L" ]; then fail "$name" "refusal wrote a lock: $(cat "$L")"; return; fi
  if [ "$(leftovers)" -ne 0 ]; then fail "$name" "temp file left behind"; return; fi
  pass "$name → refused ($reason), nothing written, nothing consumed"
}

echo "reenter-verify-after-finalise.sh"

# ── Refusals ─────────────────────────────────────────────────────────────────
mkrepo no-snap; rm -f "$S"; codefix
expect_refusal "no halt snapshot" no-snapshot

mkrepo other-doc; codefix
jq '.task_or_story_directory = "docs/bugs/bug.999.other"' "$S" > "$S.n" && mv "$S.n" "$S"
mkdir -p "$R/docs/bugs/bug.999.other"
expect_refusal "snapshot for another document" no-snapshot

mkrepo not-bug; codefix
jq '.skill = "develop-task"' "$S" > "$S.n" && mv "$S.n" "$S"
expect_refusal "snapshot for develop-task (not develop-bug)" not-a-bug-pipeline

mkrepo step5; codefix
jq '.halt_step = "5" | .halt_reason = "loop-limit"' "$S" > "$S.n" && mv "$S.n" "$S"
expect_refusal "halt_step 5 (verify loop limit halt)" not-a-finalise-halt

mkrepo nodod; codefix; rm -f "$R/$BUG_DIR"/*.dod.*
expect_refusal "no DoD file" no-dod

mkrepo accepted; codefix
printf '**Final Status:** ✅ ACCEPTED\n' > "$R/$BUG_DIR/bug.199.dod.2.example.md"
expect_refusal "newest DoD accepted (dod.2 outranks dod.1 GAPS)" dod-not-gaps

mkrepo lock-exists; codefix
cp "$S" "$L"
err=$(run 2>&1 >/dev/null); rc=$?
if [ "$rc" -eq 1 ] && printf '%s' "$err" | grep -q "refused (lock-present)" && printf '%s' "$err" | grep -q -- "--halt --reason dod-gaps-code-fix --step 7"; then
  pass "live lock at step 7 over GAPS DoD → refused (lock-present) with recovery hint"
else
  fail "live lock at step 7" "rc=$rc err=$err"
fi

mkrepo dirty-fix
echo dirty > "$R/src/code.sh"
expect_refusal "uncommitted tracked code change outside bug dir" uncommitted-fix

mkrepo no-commits
expect_refusal "no commit outside bug dir since DoD commit" no-code-moved

mkrepo docs-only
echo "note" > "$R/docs/guide.md"
git -C "$R" add docs/guide.md && git -C "$R" commit -qm "docs only"
expect_refusal "docs-only commit outside bug dir (ci.docsOnly.patterns)" no-code-moved

# ── Co-located task bug ignores parent task DoD ──────────────────────────────
mkrepo colocated-bug
TASK_DIR=docs/tasks/task.44.parent
mkdir -p "$R/$TASK_DIR"
printf '# task\n' > "$R/$TASK_DIR/task.44.parent.md"
printf '**Final Status:** ❌ GAPS IDENTIFIED\n' > "$R/$TASK_DIR/task.44.dod.1.parent.md"
printf '**Final Status:** ✅ ACCEPTED\n' > "$R/$TASK_DIR/task.44.bug.2.dod.1.sub.md"
printf '# report\n### Verify Cycle 1\n' > "$R/$TASK_DIR/task.44.bug.2.implementation.1.initial.md"
git -C "$R" add -A && git -C "$R" commit -qm "colocated bug"
codefix
printf '{"skill":"develop-bug","current_step":7,"task_or_story_id":"task.44.bug.2","task_or_story_directory":"%s","branch":"bugfix/task.44.bug.2.sub","halted_at":"2026-12-08T00:00:00Z","halt_reason":"finalise DoD gaps","halt_step":"7"}\n' "$TASK_DIR" > "$S"
err=$(run "$TASK_DIR/task.44.bug.2.implementation.1.initial.md" "$TASK_DIR" 2>&1 >/dev/null); rc=$?
if [ "$rc" -eq 1 ] && printf '%s' "$err" | grep -q "refused (dod-not-gaps)"; then
  pass "co-located task bug reads its own DoD (ACCEPTED), never parent task GAPS DoD"
else
  fail "co-located task bug DoD isolation" "rc=$rc err=$err"
fi

# ── Happy path: code fix lowers 7 → 5, writes verify_reentry & limit ─────────
mkrepo happy; codefix
out=$(run 2>&1); rc=$?
if [ "$rc" -eq 0 ] \
   && [ -f "$L" ] \
   && [ ! -f "$S" ] \
   && [ "$(jq -r '.current_step' "$L")" = "5" ] \
   && [ "$(jq -r '.verify_cycle_limit' "$L")" = "5" ] \
   && [ "$(jq -r '.verify_reentry.from_step' "$L")" = "7" ] \
   && [ "$(jq -r '.verify_reentry.reason' "$L")" = "dod-gaps-code-fix" ] \
   && [ "$(jq -r '.verify_reentry.dod_file' "$L")" = "bug.199.dod.1.example.md" ] \
   && [ "$(jq -r '.verify_reentry.report_entries' "$L")" = "2" ] \
   && [ "$(leftovers)" -eq 0 ]; then
  pass "happy path: step 7 → 5, verify_cycle_limit=5 (never lowers default), verify_reentry written, snapshot consumed"
else
  fail "happy path" "rc=$rc out=$out lock=$(cat "$L" 2>/dev/null)"
fi

# ── Budget expands past 5 when base + 2 > 5, and never lowers existing ───────
mkrepo expand-budget; codefix
printf '# report\n## QA Iteration History\n### Verify Cycle 1\n### Verify Cycle 2\n### Verify Cycle 3\n### Verify Cycle 4\n### Verify Cycle 5\n' > "$R/$BUG_DIR/bug.199.implementation.1.initial.md"
out=$(run 2>&1); rc=$?
if [ "$rc" -eq 0 ] && [ "$(jq -r '.verify_cycle_limit' "$L")" = "7" ] && [ "$(jq -r '.verify_reentry.report_entries' "$L")" = "5" ]; then
  pass "base 5 cycles → verify_cycle_limit expands to 7 (base + 2)"
else
  fail "expand budget" "rc=$rc out=$out lock=$(cat "$L" 2>/dev/null)"
fi

mkrepo keep-higher; codefix
jq '.verify_cycle_limit = 9' "$S" > "$S.n" && mv "$S.n" "$S"
out=$(run 2>&1); rc=$?
if [ "$rc" -eq 0 ] && [ "$(jq -r '.verify_cycle_limit' "$L")" = "9" ]; then
  pass "existing higher verify_cycle_limit=9 preserved (never lowered)"
else
  fail "keep higher limit" "rc=$rc out=$out lock=$(cat "$L" 2>/dev/null)"
fi

# ── Untracked DoD file (no git history) fails closed toward code moved ───────
mkrepo untracked-dod
printf '**Final Status:** ❌ GAPS IDENTIFIED\n' > "$R/$BUG_DIR/bug.199.dod.2.example.md"
out=$(run 2>&1); rc=$?
if [ "$rc" -eq 0 ] && [ "$(jq -r '.current_step' "$L")" = "5" ] && [ "$(jq -r '.verify_reentry.dod_file' "$L")" = "bug.199.dod.2.example.md" ]; then
  pass "untracked DoD file fails closed toward code moved and allows re-entry"
else
  fail "untracked DoD fail-closed" "rc=$rc out=$out"
fi

# ── Usage errors return exit 2 ───────────────────────────────────────────────
mkrepo usage-err
(cd "$R" && bash "$SCRIPT" 2>/dev/null); rc=$?
if [ "$rc" -eq 2 ]; then
  pass "missing arguments → exit 2 (usage)"
else
  fail "missing arguments" "rc=$rc (want 2)"
fi

undefined_commands_check || FAIL=$((FAIL + 1))
echo ""
echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]

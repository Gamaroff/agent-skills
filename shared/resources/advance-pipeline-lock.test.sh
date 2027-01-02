#!/usr/bin/env bash
# advance-pipeline-lock.test.sh — regression tests for advance-pipeline-lock.sh
#
# Usage: bash shared/resources/advance-pipeline-lock.test.sh
#
# Focus: the commit-changes self-advance guard. commit-changes is invoked at
# several points in a single pipeline run (create-pr Step 4, qa-fix Steps 5–6,
# the Step 8 commit, any HALT commit). It preserves the lock at every one of
# them; only `--complete`, run by Step 8's Completion Checklist, removes it
# (task 161). The lock must outlive every commit so the PreCompact/Stop hooks
# keep working and a HALT can snapshot it.
#
# Covers:
#   1–3. Nested commit-changes (current_step 4/5/6) preserves lock, step unchanged
#   4.   commit-changes at current_step 8 leaves the lock; --complete removes it (task 161)
#   4b.  Without jq: commit-changes leaves the lock and --complete removes it; a corrupt
#        lock does not make the no-op commit-changes call fail
#        (ADVANCE_LOCK_TEST_4B_ONLY, a test-only seam, stops the file here — task 165)
#   5.   Explicit --complete removes lock unconditionally (current_step 4)
#   6.   No lock file → exit 0, noop
#   7.   Every Steps 5–6 loop member (qa-story, qa-task, qa-fix, review-pr)
#        noops — lock preserved, current_step untouched. review-pr is Step 5c,
#        the loop's exit gate, and joined the arm with task 77.
#   8.   Zero-byte lock fails closed — exit non-zero, lock untouched, and
#        NOTHING on stdout. Task 90: `jq` on empty input emits nothing and exits
#        0, so this used to print "step 0 → 5", exit 0, and leave the lock empty.
#   9.   Whitespace-only lock behaves identically and is not truncated (before
#        the fix this path DESTROYED a file that had content).
#   10.  A pre-existing symlink at $LOCK.tmp does not receive the write — the
#        temp file is now `mktemp`'d on an unpredictable name in the lock's dir.
#   11.  --complete still removes a zero-byte lock. This exemption is deliberate
#        and pinned here: gating --complete on the new guard would make a corrupt
#        lock permanently unclearable, which is worse than the bug being fixed.
#   12.  A lock that PARSES but is not a JSON object (bare `null`, `[]`, `"str"`,
#        `42`) fails closed. `jq` accepts all of these, and `.current_step = 5`
#        on any of them FABRICATES `{"current_step":5}` from a file that never
#        held an object — the empty case's defect wearing a different shape.
#        Found by QA probing the fix for scenario 8.
#   13.  --restore (task.124, Phase 4) — the one restore path, in bash AND zsh:
#        no lock + snapshot → lock at halt_step, snapshot consumed; lock present →
#        exit 0 no-op, nothing touched; neither → exit 1 naming both paths;
#        snapshot for another document → exit 1, nothing written, snapshot kept;
#        relative vs absolute spellings of one directory match; a snapshot with
#        no directory (pre-task.123) is REFUSED as `legacy-snapshot` unless
#        --accept-legacy is passed (task.130); an orphaned `.pausing.<pid>`
#        claim is a candidate and the newest candidate wins (and the losing
#        same-document snapshot is consumed with it); a string halt_step is
#        stored as a number; a GNU-shaped `stat` (shimmed) still picks the newest
#        candidate, and a non-numeric mtime read degrades to 0 with a warning; a
#        snapshot's `waiting_on` is dropped by the restore; a directory holding a
#        control character (NUL, a trailing newline, U+001F, U+007F) is refused by
#        name and never chosen or consumed — the shell read of it is lossy (bug.17).
#   14.  No-lock split (task.124): `<n>` with no lock → exit 1 naming --restore
#        (the silent exit 0 hid an inert Stop hook for a whole session, obs #123);
#        `--skill <name>` and `--complete` with no lock keep exit 0 — the
#        self-advance runs standalone in nine sub-skills, and --complete must
#        stay able to clear an absent lock.
#        `--skill` with no lock but a halt snapshot or orphaned claim on disk
#        still exits 0 and names --restore on stderr; silent without either (obs #280).
#   15.  --complete removes Step 4's three records and the two 5c carry records beside the
#        lock, in BOTH arms (lock present, and no lock), and keeps every other file there
#        (task 227). Step 8's Completion Checklist used to remove them with its own `rm -f`
#        lines, and a host that could not inspect an `rm` inside the wrapped block refused
#        the whole block (obs #87).
#
# Scenarios 8–11 run under BOTH bash and zsh. macOS logins are zsh and task 51
# found a real bash/zsh divergence in a sibling shared resource, so the
# interpreter is a variable worth covering. Guarded on `command -v zsh`:
# ubuntu-latest carries no zsh, and an unguarded pass would turn CI red on
# absence rather than green on skip — the convention tracker-access.test.sh
# §12 and §45 already use.

PASS=0
FAIL=0
# shellcheck source=undefined-command-guard.sh
. "$(dirname "$0")/undefined-command-guard.sh"
SCRIPT="$(cd "$(dirname "$0")" && pwd)/advance-pipeline-lock.sh"

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; echo "        $2"; FAIL=$((FAIL + 1)); }

TMPDIR_TEST=$(mktemp -d)
trap 'rm -rf "$TMPDIR_TEST"' EXIT

# write_lock STEP → creates a lock file at $LOCK_FILE with given current_step
write_lock() {
  printf '{"current_step": %s, "story": "demo"}\n' "$1" > "$LOCK_FILE"
}

# ── Scenarios 1–3: nested commit-changes preserves the lock ──────────────────
for STEP in 4 5 6; do
  LOCK_FILE="$TMPDIR_TEST/nested-$STEP.lock"
  write_lock "$STEP"
  PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --skill commit-changes >/dev/null 2>&1
  if [ ! -f "$LOCK_FILE" ]; then
    fail "nested commit-changes at step $STEP preserves lock" "lock file was removed"
  else
    GOT=$(jq -r '.current_step' "$LOCK_FILE")
    if [ "$GOT" = "$STEP" ]; then
      pass "nested commit-changes at step $STEP preserves lock (step unchanged)"
    else
      fail "nested commit-changes at step $STEP preserves lock" "current_step changed: $STEP → $GOT"
    fi
  fi
done

# ── Scenario 4: commit-changes at step 8 leaves the lock; --complete removes it ──
# The Step 8 commit is not the end of the run: its push, Cleanup and Completion
# Checklist follow, and a pause, crash or HALT there needs the lock to resume
# from. Only --complete, after the checklist, removes it (task 161).
LOCK_FILE="$TMPDIR_TEST/terminal.lock"
write_lock 8
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --skill commit-changes >/dev/null 2>&1
RC=$?
if [ "$RC" -ne 0 ] || [ ! -f "$LOCK_FILE" ]; then
  fail "commit-changes at step 8 leaves the lock" "rc=$RC, lock present=$([ -f "$LOCK_FILE" ] && echo yes || echo no)"
elif [ "$(jq -r '.current_step' "$LOCK_FILE")" != "8" ]; then
  fail "commit-changes at step 8 leaves the lock" "current_step changed: 8 → $(jq -r '.current_step' "$LOCK_FILE")"
else
  pass "commit-changes at step 8 leaves the lock (current_step 8)"
fi
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --complete >/dev/null 2>&1
if [ -f "$LOCK_FILE" ]; then
  fail "--complete removes the lock commit-changes left at step 8" "lock file still exists"
else
  pass "--complete removes the lock commit-changes left at step 8"
fi

# ── Scenario 4b: the terminal remover and the no-op arm work without jq ─────
# --complete is the lock's one terminal remover (task 161). Gated behind the jq check it
# exited 0 and left the lock, so a jq-less host could never finish Step 8 (task.161 QA
# cycle 1, CR-1). `--skill commit-changes` removes nothing and must not need jq or a
# parsable lock either (CR-3). PATH holds only the external commands those two arms run
# (`dirname` when the script loads, `rm` for --complete) and no jq. The script runs under an
# absolute "$BASH_BIN", so bash need not be on PATH; `echo` is a builtin. `command -v` answers
# one of three ways, and each has its own arm. An absolute path is linked. A bare name is a
# builtin, and linking it would make a self-referencing link, so it is skipped (task 162). An empty
# answer is a missing command: setup fails there, naming it, and the two no-jq assertions below do
# not run, rather than failing later for the setup's reason under their own names (task 163;
# task.162 gate.1 CR-2). An arm that starts needing another command fails here, visibly, instead of
# finding it on an over-linked PATH. The builtin arm prints a SKIP line, because nothing else can see
# it: a linked builtin is a dangling self-link no no-jq command uses, so the file passed either way.
# ADVANCE_LOCK_TEST_4B_CMDS is a test-only seam: advance-pipeline-lock-4b-setup.test.mjs sets it to
# reach the empty and builtin arms, which the literal list never does. Unset, it is `rm dirname`
# (task 164; task.163 SC5). When it is set the file says so, so a value exported in a developer's
# shell shows in the direct `npm test` run instead of silently changing 4b (task 164, QA-164-9).
NOJQ_BIN="$TMPDIR_TEST/nojq-bin"
mkdir -p "$NOJQ_BIN"
NOJQ_SETUP_OK=1
if [ -n "${ADVANCE_LOCK_TEST_4B_CMDS:-}" ]; then
  echo "  NOTE  4b: ADVANCE_LOCK_TEST_4B_CMDS is set — the command list is '${ADVANCE_LOCK_TEST_4B_CMDS}' (test-only seam)"
fi
read -r -a NOJQ_CMDS <<< "${ADVANCE_LOCK_TEST_4B_CMDS:-rm dirname}"
for c in "${NOJQ_CMDS[@]}"; do
  p=$(command -v "$c")
  case "$p" in
    "") fail "4b setup: '$c' not found on PATH" "the no-jq fixture cannot link a command that does not resolve"; NOJQ_SETUP_OK=0 ;;
    /*) ln -sf "$p" "$NOJQ_BIN/$c" ;;
    *) echo "  SKIP  4b: '$c' is a builtin, not linked" ;; # linking it would self-reference
  esac
done
BASH_BIN=$(command -v bash)
LOCK_FILE="$TMPDIR_TEST/nojq.lock"
if [ "$NOJQ_SETUP_OK" -eq 1 ]; then
  write_lock 8
  ERR=$(PATH="$NOJQ_BIN" PIPELINE_LOCK="$LOCK_FILE" "$BASH_BIN" "$SCRIPT" --skill commit-changes 2>&1 >/dev/null)
  RC=$?
  # The jq gate also exits 0 and leaves the lock, so the lock alone cannot tell the pre-gate arm
  # from the gate. Its own line, and the gate's absence, can (task.161 QA cycle 2, CR-3).
  if [ "$RC" -ne 0 ] || [ ! -f "$LOCK_FILE" ]; then
    fail "without jq, commit-changes at step 8 leaves the lock" "rc=$RC, lock present=$([ -f "$LOCK_FILE" ] && echo yes || echo no)"
  elif ! echo "$ERR" | grep -q "lock preserved (--complete ends the run)" || echo "$ERR" | grep -q "jq not installed"; then
    fail "without jq, commit-changes at step 8 leaves the lock" "answered by the jq gate, not the commit-changes arm: $ERR"
  else
    pass "without jq, commit-changes at step 8 leaves the lock (its own arm, not the jq gate)"
  fi
  PATH="$NOJQ_BIN" PIPELINE_LOCK="$LOCK_FILE" "$BASH_BIN" "$SCRIPT" --complete >/dev/null 2>&1
  RC=$?
  if [ "$RC" -ne 0 ] || [ -f "$LOCK_FILE" ]; then
    fail "without jq, --complete removes the lock" "rc=$RC, lock present=$([ -f "$LOCK_FILE" ] && echo yes || echo no)"
  else
    pass "without jq, --complete removes the lock"
  fi
fi
printf 'not json{' > "$LOCK_FILE"
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --skill commit-changes >/dev/null 2>&1
RC=$?
if [ "$RC" -ne 0 ] || [ "$(cat "$LOCK_FILE")" != "not json{" ]; then
  fail "commit-changes on a corrupt lock is a no-op (exit 0, untouched)" "rc=$RC"
else
  pass "commit-changes on a corrupt lock is a no-op (exit 0, untouched)"
fi

# Test-only early exit (task 165): advance-pipeline-lock-4b-setup.test.mjs needs scenario 4b and
# nothing after it, and the rest of the file — the zsh passes of 13–15 included — ran three times
# per `npm test` for it. Unset in every normal run. When it is set the file says so, so a value
# exported in a developer's shell shows in the direct `npm test` run instead of silently shortening
# it. The summary is the file's own, so the 0/1 rule is unchanged.
if [ -n "${ADVANCE_LOCK_TEST_4B_ONLY:-}" ]; then
  echo "  NOTE  4b-only: ADVANCE_LOCK_TEST_4B_ONLY is set — stopping after scenario 4b (test-only seam)"
  echo ""
  undefined_commands_check || FAIL=$((FAIL + 1))
  echo "Results: $PASS passed, $FAIL failed"
  [ "$FAIL" -eq 0 ] && exit 0 || exit 1
fi

# ── Scenario 5: explicit --complete removes lock unconditionally ─────────────
LOCK_FILE="$TMPDIR_TEST/complete.lock"
write_lock 4
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --complete >/dev/null 2>&1
if [ -f "$LOCK_FILE" ]; then
  fail "--complete removes lock unconditionally (step 4)" "lock file still exists"
else
  pass "--complete removes lock unconditionally (step 4)"
fi

# ── Scenario 6: no lock file → exit 0, noop ──────────────────────────────────
LOCK_FILE="$TMPDIR_TEST/absent.lock"
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --skill commit-changes >/dev/null 2>&1
RC=$?
if [ "$RC" -eq 0 ] && [ ! -f "$LOCK_FILE" ]; then
  pass "no lock file → exit 0 noop"
else
  fail "no lock file → exit 0 noop" "rc=$RC, lock present=$([ -f "$LOCK_FILE" ] && echo yes || echo no)"
fi

# ── Scenario 7: Steps 5–6 loop members noop, leaving the lock untouched ──────
#
# The orchestrator drives this loop explicitly, so no member may advance the
# lock. Note what this does and does NOT prove: an unlisted skill also exits 0
# via the `*)` catch-all, so removing any name from the loop arm leaves these
# assertions green. They pin the CONTRACT (a loop member must not advance the
# lock), not the presence of the arm. See task 77 §8 — that mutation is
# expected not to hold, and the diagnosis is redundant source, not a vacuous
# test.
for SKILL in qa-story qa-task qa-fix review-pr; do
  for STEP in 5 6; do
    LOCK_FILE="$TMPDIR_TEST/loop-$SKILL-$STEP.lock"
    write_lock "$STEP"
    PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --skill "$SKILL" >/dev/null 2>&1
    RC=$?
    if [ ! -f "$LOCK_FILE" ]; then
      fail "$SKILL at step $STEP noops" "lock file was removed"
    elif [ "$RC" -ne 0 ]; then
      fail "$SKILL at step $STEP noops" "exit code $RC, expected 0"
    else
      GOT=$(jq -r '.current_step' "$LOCK_FILE")
      if [ "$GOT" = "$STEP" ]; then
        pass "$SKILL at step $STEP noops (lock preserved, step unchanged)"
      else
        fail "$SKILL at step $STEP noops" "current_step changed: $STEP → $GOT"
      fi
    fi
  done
done

# ── Scenario 7b: the QA loop's position is `qa_phase`, and the helper stays monotonic (task.123) ──
#
# Inside the loop the lock reads `current_step: 5` throughout and a `qa_phase`
# field names 5a/5b/5c. The helper gains nothing for this: it must (a) accept a
# lock carrying `qa_phase` as a valid object, (b) preserve the field on every
# path — noop, advance and --skill — and (c) still refuse a backward move, which
# is the monotonic pin that makes `qa_phase` necessary in the first place.
write_phase_lock() { # $1 = step, $2 = qa_phase
  printf '{"current_step": %s, "qa_phase": "%s", "story": "demo"}\n' "$1" "$2" > "$LOCK_FILE"
}

LOCK_FILE="$TMPDIR_TEST/qa-phase-noop.lock"
write_phase_lock 5 5b
OUT=$(PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" 5 2>/dev/null); RC=$?
if [ "$RC" -ne 0 ]; then
  fail "advance 5 on a step-5 lock with qa_phase noops" "exit $RC"
elif [ "$(jq -r '.current_step' "$LOCK_FILE")" != "5" ] || [ "$(jq -r '.qa_phase' "$LOCK_FILE")" != "5b" ]; then
  fail "advance 5 on a step-5 lock with qa_phase noops" "lock changed: $(cat "$LOCK_FILE")"
else
  pass "advance 5 on a step-5 lock with qa_phase noops (step 5, qa_phase 5b preserved)"
fi

LOCK_FILE="$TMPDIR_TEST/qa-phase-backward.lock"
write_phase_lock 6 5a
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" 5 >/dev/null 2>&1; RC=$?
if [ "$RC" -ne 0 ] || [ "$(jq -r '.current_step' "$LOCK_FILE")" != "6" ]; then
  fail "advance still refuses 6 → 5 (monotonic pin)" "rc=$RC, current_step=$(jq -r '.current_step' "$LOCK_FILE")"
else
  pass "advance still refuses 6 → 5 (monotonic pin — the reason qa_phase exists)"
fi

LOCK_FILE="$TMPDIR_TEST/qa-phase-exit.lock"
write_phase_lock 5 5c
PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" 7 >/dev/null 2>&1; RC=$?
if [ "$RC" -ne 0 ] || [ "$(jq -r '.current_step' "$LOCK_FILE")" != "7" ]; then
  fail "advance 5 → 7 on loop exit" "rc=$RC, current_step=$(jq -r '.current_step' "$LOCK_FILE")"
elif [ "$(jq -r '.qa_phase' "$LOCK_FILE")" != "5c" ]; then
  fail "advance 5 → 7 preserves qa_phase" "qa_phase was rewritten: $(cat "$LOCK_FILE")"
else
  pass "advance 5 → 7 on loop exit (qa_phase 5c preserved — only the Stop hook's case 5 reads it)"
fi

for SKILL in qa-story qa-task qa-fix review-pr; do
  LOCK_FILE="$TMPDIR_TEST/qa-phase-skill-$SKILL.lock"
  write_phase_lock 5 5b
  PIPELINE_LOCK="$LOCK_FILE" bash "$SCRIPT" --skill "$SKILL" >/dev/null 2>&1; RC=$?
  if [ "$RC" -ne 0 ] || [ "$(jq -r '.current_step' "$LOCK_FILE")" != "5" ] || [ "$(jq -r '.qa_phase' "$LOCK_FILE")" != "5b" ]; then
    fail "--skill $SKILL on a qa_phase lock noops" "rc=$RC, lock: $(cat "$LOCK_FILE")"
  else
    pass "--skill $SKILL on a qa_phase lock noops (step and qa_phase untouched)"
  fi
done

# ── Scenarios 8–11: malformed-lock fail-closed + temp-write hardening ────────
#
# Parameterised on the interpreter so the same four assertions run under bash and
# zsh without being written twice. The script's shebang says bash, but nothing
# stops a zsh shell invoking it directly.
run_malformed_lock_scenarios() {
  SH="$1"

  # ── 8. Zero-byte lock → fail closed ────────────────────────────────────────
  # Three separate claims, each of which was false before the fix: non-zero exit,
  # lock untouched, and no success line. The third matters most — the whole
  # defect is that a caller was TOLD the pipeline advanced.
  LOCK_FILE="$TMPDIR_TEST/empty-$SH.lock"
  : > "$LOCK_FILE"
  OUT=$(PIPELINE_LOCK="$LOCK_FILE" "$SH" "$SCRIPT" 5 2>/dev/null)
  RC=$?
  SIZE=$(wc -c < "$LOCK_FILE" | tr -d ' ')
  if [ "$RC" -eq 0 ]; then
    fail "[$SH] zero-byte lock fails closed" "exit 0, expected non-zero"
  elif [ "$SIZE" != "0" ]; then
    fail "[$SH] zero-byte lock fails closed" "lock was written: $SIZE bytes"
  elif [ -n "$OUT" ]; then
    fail "[$SH] zero-byte lock fails closed" "success line on stdout: $OUT"
  else
    pass "[$SH] zero-byte lock fails closed (exit $RC, untouched, silent stdout)"
  fi

  # ── 9. Whitespace-only lock → fail closed, and NOT truncated ───────────────
  # Distinct from scenario 8: this file has content, and the pre-fix path
  # replaced it with jq's empty output — a destructive silent success.
  LOCK_FILE="$TMPDIR_TEST/whitespace-$SH.lock"
  printf '   \n\t\n' > "$LOCK_FILE"
  BEFORE=$(wc -c < "$LOCK_FILE" | tr -d ' ')
  OUT=$(PIPELINE_LOCK="$LOCK_FILE" "$SH" "$SCRIPT" 5 2>/dev/null)
  RC=$?
  AFTER=$(wc -c < "$LOCK_FILE" | tr -d ' ')
  if [ "$RC" -eq 0 ]; then
    fail "[$SH] whitespace-only lock fails closed" "exit 0, expected non-zero"
  elif [ "$AFTER" != "$BEFORE" ]; then
    fail "[$SH] whitespace-only lock fails closed" "truncated: $BEFORE → $AFTER bytes"
  elif [ -n "$OUT" ]; then
    fail "[$SH] whitespace-only lock fails closed" "success line on stdout: $OUT"
  else
    pass "[$SH] whitespace-only lock fails closed (exit $RC, $AFTER bytes intact)"
  fi

  # ── 10. A symlink at $LOCK.tmp must not receive the write ──────────────────
  # Asserts BOTH halves: the canary is untouched AND the advance still succeeds.
  # Checking only the canary would pass a version that simply stopped working.
  LOCK_FILE="$TMPDIR_TEST/symlink-$SH.lock"
  write_lock 1
  CANARY="$TMPDIR_TEST/canary-$SH.txt"
  echo "CANARY-UNTOUCHED" > "$CANARY"
  ln -sf "$CANARY" "$LOCK_FILE.tmp"
  PIPELINE_LOCK="$LOCK_FILE" "$SH" "$SCRIPT" 3 >/dev/null 2>&1
  RC=$?
  GOT_CANARY=$(cat "$CANARY")
  GOT_STEP=$(jq -r '.current_step' "$LOCK_FILE" 2>/dev/null)
  if [ "$GOT_CANARY" != "CANARY-UNTOUCHED" ]; then
    fail "[$SH] symlink at \$LOCK.tmp is not followed" "canary was overwritten: $GOT_CANARY"
  elif [ "$RC" -ne 0 ]; then
    fail "[$SH] symlink at \$LOCK.tmp is not followed" "advance failed with exit $RC"
  elif [ "$GOT_STEP" != "3" ]; then
    fail "[$SH] symlink at \$LOCK.tmp is not followed" "lock not advanced: current_step=$GOT_STEP"
  else
    pass "[$SH] symlink at \$LOCK.tmp is not followed (canary intact, lock advanced 1 → 3)"
  fi

  # ── 12. A parseable non-object lock fails closed ───────────────────────────
  # Four shapes, because `jq` accepts every one of them and the assignment
  # fabricates an object from each. Asserting only `null` would leave the arm
  # satisfiable by a guard that special-cased that one literal.
  for SHAPE in 'null' '[]' '"str"' '42'; do
    LOCK_FILE="$TMPDIR_TEST/nonobject-$SH-$(echo "$SHAPE" | tr -dc '[:alnum:]').lock"
    printf '%s' "$SHAPE" > "$LOCK_FILE"
    OUT=$(PIPELINE_LOCK="$LOCK_FILE" "$SH" "$SCRIPT" 5 2>/dev/null)
    RC=$?
    AFTER=$(cat "$LOCK_FILE")
    if [ "$RC" -eq 0 ]; then
      fail "[$SH] non-object lock $SHAPE fails closed" "exit 0, expected non-zero"
    elif [ "$AFTER" != "$SHAPE" ]; then
      fail "[$SH] non-object lock $SHAPE fails closed" "lock rewritten: $SHAPE -> $AFTER"
    elif [ -n "$OUT" ]; then
      fail "[$SH] non-object lock $SHAPE fails closed" "success line on stdout: $OUT"
    else
      pass "[$SH] non-object lock $SHAPE fails closed (exit $RC, untouched, silent)"
    fi
  done

  # ── 11. --complete stays exempt from the new guard ─────────────────────────
  # Pins the §4 exemption. A corrupt lock that cannot be cleared is a worse
  # failure than the silent success this task fixes, so widening the guard to
  # cover --complete must break a test rather than ship.
  LOCK_FILE="$TMPDIR_TEST/complete-empty-$SH.lock"
  : > "$LOCK_FILE"
  PIPELINE_LOCK="$LOCK_FILE" "$SH" "$SCRIPT" --complete >/dev/null 2>&1
  RC=$?
  if [ -f "$LOCK_FILE" ]; then
    fail "[$SH] --complete removes a zero-byte lock" "lock still exists (guard over-applied)"
  elif [ "$RC" -ne 0 ]; then
    fail "[$SH] --complete removes a zero-byte lock" "exit code $RC, expected 0"
  else
    pass "[$SH] --complete removes a zero-byte lock (exemption holds)"
  fi
}

run_malformed_lock_scenarios bash

if command -v zsh >/dev/null 2>&1; then
  run_malformed_lock_scenarios zsh
else
  echo "  SKIP  zsh interpreter pass for scenarios 8-11 (zsh not on this host)"
fi

# ── Scenario 13: --restore ───────────────────────────────────────────────────
run_restore_scenarios() {
  local SH="$1"
  local R="$TMPDIR_TEST/restore-$SH"
  mkdir -p "$R/doc" "$R/other" "$R/state"
  local L="$R/state/lock" S="$R/state/last-halt.json"

  # no lock + snapshot → lock rebuilt at halt_step, halt fields gone, snapshot consumed
  printf '{"skill":"develop-task","task_or_story_directory":"%s","branch":"feature/x","current_step":5,"qa_phase":"5b","halted_at":"t","halt_reason":"loop-limit","halt_step":"5"}\n' "$R/doc" > "$S"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -ne 0 ] || [ ! -f "$L" ]; then
    fail "[$SH] --restore: no lock + snapshot → lock rebuilt" "rc=$RC out=$OUT"
  elif [ "$(jq -c '[.current_step, .branch, .qa_phase, (.halt_step // "absent"), (.halt_reason // "absent"), (.halted_at // "absent")]' "$L")" != '[5,"feature/x","5b","absent","absent","absent"]' ]; then
    fail "[$SH] --restore: halt fields stripped, pipeline fields kept, halt_step → numeric current_step" "lock: $(jq -c . "$L")"
  elif [ -f "$S" ]; then
    fail "[$SH] --restore: snapshot consumed" "snapshot still present"
  elif ! echo "$OUT" | grep -q "lock restored from .* at step 5"; then
    fail "[$SH] --restore: announces the source and step" "out=$OUT"
  else
    pass "[$SH] --restore: no lock + snapshot → lock at halt_step 5 (numeric), halt fields stripped, snapshot consumed"
  fi

  # task.201: the resolved up-front answers survive the restore, so a resume asks nothing they settle
  printf '{"task_or_story_directory":"%s","current_step":4,"answers":{"base":"develop","target":"develop","mode":"standard","skips":[]},"answer_sources":{"base":"recommended"},"halted_at":"t","halt_reason":"x","halt_step":"4"}\n' "$R/doc" > "$S"
  rm -f "$L"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[.answers.base, .answers.target, .answer_sources.base, .current_step]' "$L")" = '["develop","develop","recommended",4]' ]; then
    pass "[$SH] --restore: the lock's answers and answer_sources survive (task.201)"
  else
    fail "[$SH] --restore: the lock's answers and answer_sources survive (task.201)" "rc=$RC lock: $(jq -c . "$L" 2>/dev/null)"
  fi

  # a waiting_on captured in a PreCompact snapshot does not survive the restore (QA cycle 2, CR-3)
  printf '{"task_or_story_directory":"%s","current_step":3,"paused_at":"t","pause_reason":"precompact","waiting_on":{"kind":"agent","label":"stale","since":"2026-01-01T00:00:00Z","budget_minutes":10}}\n' "$R/doc" > "$S"
  rm -f "$L"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[has("waiting_on"), .current_step, (.pause_reason // "absent")]' "$L")" = '[false,3,"absent"]' ]; then
    pass "[$SH] --restore: a snapshot's waiting_on is dropped (a rebuilt lock waits on nothing)"
  else
    fail "[$SH] --restore: waiting_on dropped" "rc=$RC lock=$(jq -c . "$L" 2>/dev/null)"
  fi

  # task.381: the restore keeps the phase an owner-decision halt wrote, so the run reviews again
  printf '{"task_or_story_directory":"%s","current_step":5,"qa_phase":"5a","halted_at":"t","halt_reason":"owner-decision","halt_step":"5"}\n' "$R/doc" > "$S"
  rm -f "$L"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[.current_step, .qa_phase, (.halt_reason // "absent")]' "$L")" = '[5,"5a","absent"]' ]; then
    pass "[$SH] --restore: an owner-decision snapshot keeps qa_phase 5a (task.381)"
  else
    fail "[$SH] --restore: owner-decision keeps qa_phase 5a" "rc=$RC lock=$(jq -c . "$L" 2>/dev/null)"
  fi
  printf '{"skill":"develop-task","task_or_story_directory":"%s","branch":"feature/x","current_step":5,"qa_phase":"5b","halted_at":"t","halt_reason":"loop-limit","halt_step":"5"}\n' "$R/doc" > "$S"
  rm -f "$L"; PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1

  # lock present → exit 0 no-op; a snapshot beside it is left alone
  printf '{"task_or_story_directory":"%s","halt_step":2}\n' "$R/doc" > "$S"
  BEFORE=$(cat "$L")
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(cat "$L")" = "$BEFORE" ] && [ -f "$S" ]; then
    pass "[$SH] --restore: lock present → exit 0, lock and snapshot untouched"
  else
    fail "[$SH] --restore: lock present → no-op" "rc=$RC changed=$([ "$(cat "$L")" != "$BEFORE" ] && echo yes || echo no) snapshot=$([ -f "$S" ] && echo kept || echo consumed)"
  fi
  rm -f "$L" "$S"

  # neither → exit 1 naming both paths, nothing written
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -ne 0 ] && [ ! -f "$L" ] && echo "$OUT" | grep -q "$S" && echo "$OUT" | grep -q "pausing"; then
    pass "[$SH] --restore: no snapshot and no claim → exit 1 naming both paths, nothing written"
  else
    fail "[$SH] --restore: neither → exit 1" "rc=$RC lock=$([ -f "$L" ] && echo yes || echo no) out=$OUT"
  fi

  # snapshot for another document → exit 1, nothing written, snapshot kept
  printf '{"task_or_story_directory":"%s","halt_step":4}\n' "$R/other" > "$S"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -ne 0 ] && [ ! -f "$L" ] && [ -f "$S" ] && echo "$OUT" | grep -q "refusing to restore"; then
    pass "[$SH] --restore: snapshot for another document → exit 1, nothing written, snapshot kept"
  else
    fail "[$SH] --restore: other-document refusal" "rc=$RC lock=$([ -f "$L" ] && echo yes || echo no) snap=$([ -f "$S" ] && echo kept || echo gone) out=$OUT"
  fi
  rm -f "$S"

  # relative snapshot dir vs absolute doc-dir: one directory, restored
  ( cd "$R" && printf '{"task_or_story_directory":"./doc/","halt_step":3}\n' > state/last-halt.json \
      && PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1 )
  if [ -f "$L" ] && [ "$(jq -r '.current_step' "$L")" = "3" ]; then
    pass "[$SH] --restore: relative snapshot dir vs absolute doc-dir match (canonicalised)"
  else
    fail "[$SH] --restore: canonicalised match" "lock=$([ -f "$L" ] && jq -c . "$L" || echo absent)"
  fi
  rm -f "$L" "$S"

  # a snapshot with no directory (pre-task.123 shape) is REFUSED by name unless --accept-legacy
  # is passed: it can belong to any document, and a match by absence is a guess (task.130,
  # PR #436 review CR-5).
  printf '{"current_step":7,"halt_step":7}\n' > "$S"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 1 ] && [ ! -f "$L" ] && [ -f "$S" ] && printf '%s' "$OUT" | grep -q "legacy-snapshot"; then
    pass "[$SH] --restore: snapshot without task_or_story_directory → exit 1 'legacy-snapshot', nothing written, snapshot kept"
  else
    fail "[$SH] --restore: legacy snapshot refused" "rc=$RC lock=$([ -f "$L" ] && echo present || echo absent) snap=$([ -f "$S" ] && echo kept || echo gone) out=$OUT"
  fi
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --accept-legacy "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r '.current_step' "$L")" = "7" ] && [ ! -f "$S" ]; then
    pass "[$SH] --restore --accept-legacy: the legacy snapshot is restored and consumed"
  else
    fail "[$SH] --restore --accept-legacy" "rc=$RC"
  fi
  # …and the restored lock CARRIES the directory the operator asserted, so the recovery sticks:
  # the next pause or HALT snapshots a matched candidate, not a legacy one (task.130 5c CR-1).
  # Proven end to end — a second --restore WITHOUT the flag from a snapshot of that lock succeeds.
  if [ "$(jq -r '.task_or_story_directory // ""' "$L")" = "$R/doc" ]; then
    pass "[$SH] --restore --accept-legacy: the rebuilt lock is stamped with task_or_story_directory"
  else
    fail "[$SH] --restore --accept-legacy: directory stamp" "lock=$(jq -c . "$L")"
  fi
  jq '. + {halted_at:"t", halt_reason:"x", halt_step:7}' "$L" > "$S"; rm -f "$L"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ -f "$L" ] && [ ! -f "$S" ]; then
    pass "[$SH] --restore --accept-legacy: a snapshot of the rebuilt lock restores again WITHOUT the flag"
  else
    fail "[$SH] --restore --accept-legacy: recovery sticks" "rc=$RC"
  fi
  rm -f "$L" "$S"
  # A candidate that already names a directory keeps its own under the flag — the stamp
  # fills an absence, it never overwrites. The candidate's spelling (`./doc/`, read from $R)
  # is canon-equal to the `$R/doc` passed but textually different, so an unconditional
  # `.task_or_story_directory = $dir` turns this red; seeding `$R/doc` itself could not tell
  # the fill from the overwrite (task.130 gate 7 QA-14; task.133).
  ( cd "$R" && printf '{"task_or_story_directory":"./doc/","current_step":4}\n' > "$S" \
      && PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --accept-legacy "$R/doc" >/dev/null 2>&1 )
  if [ -f "$L" ] && [ "$(jq -r '.task_or_story_directory' "$L")" = "./doc/" ] && [ "$(jq -r '.current_step' "$L")" = "4" ]; then
    pass "[$SH] --restore --accept-legacy: a matched candidate keeps its own directory spelling"
  else
    fail "[$SH] --restore --accept-legacy: no overwrite" "lock=$([ -f "$L" ] && jq -c . "$L" || echo absent)"
  fi
  rm -f "$L" "$S"

  # A bystander legacy snapshot beside a matched claim: the restore succeeds from the claim, so
  # the --accept-legacy advice is noise — it prints only when NOTHING restores (task.130 5c CR-2).
  # The legacy snapshot is the NEWER file, so mtime alone would have preferred it.
  printf '{"task_or_story_directory":"%s","current_step":6}\n' "$R/doc" > "$L.pausing.5151"
  touch -t 202601010000 "$L.pausing.5151"
  printf '{"current_step":2,"halt_step":2}\n' > "$S"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r '.current_step' "$L")" = "6" ] && [ -f "$S" ] \
      && ! printf '%s' "$OUT" | grep -q -- '--accept-legacy'; then
    pass "[$SH] --restore: matched claim + bystander legacy snapshot → restored from the claim, no --accept-legacy advice, legacy kept"
  else
    fail "[$SH] --restore: quiet bystander advice" "rc=$RC lock=$([ -f "$L" ] && jq -c . "$L" || echo absent) snap=$([ -f "$S" ] && echo kept || echo gone) out=$OUT"
  fi
  rm -f "$L" "$S" "$L.pausing.5151"
  # …and a legacy-only candidate set still names the flag, once, on the refusal.
  printf '{"current_step":2,"halt_step":2}\n' > "$S"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 1 ] && [ ! -f "$L" ] && [ "$(printf '%s\n' "$OUT" | grep -c -- '--accept-legacy')" -eq 1 ]; then
    pass "[$SH] --restore: legacy-only → exit 1 and the --accept-legacy advice exactly once"
  else
    fail "[$SH] --restore: legacy-only advice" "rc=$RC out=$OUT"
  fi
  rm -f "$L" "$S"

  # --restore --which prints the path --restore would consume, writes nothing, consumes nothing
  # (task.130): same selection function, so the two cannot disagree. Set up a snapshot AND a
  # newer orphaned claim for this document; --which must name the claim, --restore must then
  # consume that same claim.
  printf '{"task_or_story_directory":"%s","halt_step":5,"qa_max_cycles":5}\n' "$R/doc" > "$S"
  touch -t 202601010000 "$S"
  printf '{"task_or_story_directory":"%s","current_step":5,"qa_max_cycles":7}\n' "$R/doc" > "$L.pausing.4242"
  WHICH=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --which "$R/doc" 2>/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ "$WHICH" = "$L.pausing.4242" ] && [ ! -f "$L" ] && [ -f "$S" ] && [ -f "$L.pausing.4242" ]; then
    pass "[$SH] --restore --which: names the newest same-document candidate; no writes, nothing consumed"
  else
    fail "[$SH] --restore --which" "rc=$RC which='$WHICH' lock=$([ -f "$L" ] && echo present || echo absent) snap=$([ -f "$S" ] && echo kept || echo gone) claim=$([ -f "$L.pausing.4242" ] && echo kept || echo gone)"
  fi
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  RESTORED_FROM=$(printf '%s\n' "$OUT" | sed -nE 's/^advance-pipeline-lock: lock restored from (.*) at step .*/\1/p')
  if [ "$RC" -eq 0 ] && [ "$RESTORED_FROM" = "$WHICH" ] && [ "$(jq -r '.qa_max_cycles' "$L")" = "7" ]; then
    pass "[$SH] --restore consumes exactly the candidate --which named (budget read from the claim: 7)"
  else
    fail "[$SH] --restore vs --which agreement" "rc=$RC restored_from='$RESTORED_FROM' which='$WHICH' out=$OUT"
  fi
  rm -f "$L" "$S" "$L.pausing.4242"

  # A TRAILING flag is a usage error, never a consuming restore (task.130 QA cycle 1, bug 1):
  # `--restore <dir> --which` used to drop the flag and restore.
  printf '{"task_or_story_directory":"%s","halt_step":5}\n' "$R/doc" > "$S"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" --which 2>&1); RC=$?
  if [ "$RC" -eq 1 ] && [ ! -f "$L" ] && [ -f "$S" ] && printf '%s' "$OUT" | grep -q "flags BEFORE"; then
    pass "[$SH] --restore <dir> --which (trailing flag) → exit 1 usage, no lock, snapshot kept"
  else
    fail "[$SH] --restore trailing flag" "rc=$RC lock=$([ -f "$L" ] && echo CREATED || echo absent) snap=$([ -f "$S" ] && echo kept || echo CONSUMED) out=$(printf '%s' "$OUT" | head -1)"
  fi
  rm -f "$L" "$S"

  # --which with a lock present: stdout is EMPTY (the notice goes to stderr), exit 0 (CR-4).
  printf '{"current_step":5}\n' > "$L"
  WHICH=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --which "$R/doc" 2>/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ -z "$WHICH" ]; then
    pass "[$SH] --restore --which with a lock present → empty stdout, exit 0 (notice on stderr)"
  else
    fail "[$SH] --which with lock present" "rc=$RC stdout='$WHICH'"
  fi
  rm -f "$L"

  # An exported ACCEPT_LEGACY in the environment must NOT accept a legacy snapshot (CR-6).
  printf '{"current_step":7,"halt_step":7}\n' > "$S"
  ACCEPT_LEGACY=1 PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 1 ] && [ ! -f "$L" ] && [ -f "$S" ]; then
    pass "[$SH] --restore ignores an exported ACCEPT_LEGACY=1 — only the flag raises it"
  else
    fail "[$SH] env ACCEPT_LEGACY ignored" "rc=$RC lock=$([ -f "$L" ] && echo CREATED || echo absent)"
  fi
  rm -f "$L" "$S"

  # Provenance over mtime (task.130 QA cycle 3, CR-6; cycle 4, CR-4): under --accept-legacy a
  # directory-MATCHED claim is chosen over a NEWER legacy snapshot, and — because the legacy file
  # is MINE under the flag and lost — a consuming --restore removes it as a loser. Both halves
  # are asserted: the selection via --which, the consume via --restore.
  printf '{"task_or_story_directory":"%s","current_step":5,"qa_max_cycles":7}\n' "$R/doc" > "$L.pausing.4343"
  touch -t 202601010000 "$L.pausing.4343"
  printf '{"current_step":3,"halt_step":3}\n' > "$S"     # legacy, NEWER
  WHICH=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --accept-legacy --which "$R/doc" 2>/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ "$WHICH" = "$L.pausing.4343" ]; then
    pass "[$SH] --restore --accept-legacy --which: a directory-matched claim outranks a newer legacy snapshot"
  else
    fail "[$SH] provenance-first ranking" "rc=$RC which='$WHICH'"
  fi
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --accept-legacy "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r '.qa_max_cycles' "$L")" = "7" ] && [ ! -f "$L.pausing.4343" ] && [ ! -f "$S" ]; then
    pass "[$SH] --restore --accept-legacy: restores from the matched claim and consumes the losing legacy snapshot"
  else
    fail "[$SH] provenance-first consume" "rc=$RC lock=$([ -f "$L" ] && jq -c . "$L" || echo absent) legacy=$([ -f "$S" ] && echo KEPT || echo consumed) out=$OUT"
  fi
  rm -f "$L" "$S" "$L.pausing.4343"

  # --which with nothing usable → exit 1, same stderr as --restore, nothing written
  WHICH=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --which "$R/doc" 2>/dev/null); RC=$?
  if [ "$RC" -eq 1 ] && [ -z "$WHICH" ] && [ ! -f "$L" ]; then
    pass "[$SH] --restore --which: nothing usable → exit 1, empty stdout, no lock fabricated"
  else
    fail "[$SH] --restore --which with nothing usable" "rc=$RC which='$WHICH'"
  fi
  rm -f "$L" "$S"

  # A directory holding a control character is refused before the compare (bug.17). The shell
  # read of the directory is not a faithful copy of the JSON string: zsh keeps an embedded NUL
  # and `cd` in canon() truncates at it, and BOTH shells strip a trailing newline in command
  # substitution — so `<doc>\u0000x` (zsh) and `<doc>\n` (bash and zsh) each read back as `<doc>`
  # and passed the provenance check for a string the candidate does not hold.
  local CTRL
  for CTRL in '\\u0000x' '\\n' '\\u001f' '\\u007f'; do
    # shellcheck disable=SC2059 # CTRL is a literal JSON escape spliced into the format on purpose
    printf "{\"task_or_story_directory\":\"%s${CTRL}\",\"current_step\":6}\n" "$R/doc" > "$L.pausing.6161"
    WHICH=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --which "$R/doc" 2>/dev/null); RC=$?
    OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC2=$?
    if [ "$RC" -eq 1 ] && [ -z "$WHICH" ] && [ "$RC2" -eq 1 ] && [ ! -f "$L" ] && [ -f "$L.pausing.6161" ] \
        && printf '%s' "$OUT" | grep -q "control character"; then
      pass "[$SH] --restore: a directory with a control character (${CTRL#\\}) is refused by name — never chosen, nothing written, claim kept"
    else
      fail "[$SH] --restore: control-character directory (${CTRL#\\}) refused" "which rc=$RC stdout='$WHICH' restore rc=$RC2 lock=$([ -f "$L" ] && echo CREATED || echo absent) claim=$([ -f "$L.pausing.6161" ] && echo kept || echo CONSUMED) out=$OUT"
    fi
    rm -f "$L" "$L.pausing.6161"
  done
  # …and beside a genuine same-document snapshot, the NEWER control-character claim neither wins
  # nor is consumed as a loser: it was never this document's candidate.
  printf '{"task_or_story_directory":"%s","halt_step":4}\n' "$R/doc" > "$S"
  touch -t 202601010000 "$S"
  printf '{"task_or_story_directory":"%s\\u0000x","current_step":6}\n' "$R/doc" > "$L.pausing.6262"
  WHICH=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore --which "$R/doc" 2>/dev/null); RC=$?
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" >/dev/null 2>&1; RC2=$?
  if [ "$RC" -eq 0 ] && [ "$WHICH" = "$S" ] && [ "$RC2" -eq 0 ] && [ "$(jq -r '.current_step' "$L")" = "4" ] && [ -f "$L.pausing.6262" ]; then
    pass "[$SH] --restore: a newer NUL-directory claim loses to a matched snapshot and is not consumed"
  else
    fail "[$SH] --restore: NUL claim beside a matched snapshot" "which rc=$RC which='$WHICH' restore rc=$RC2 step=$(jq -r '.current_step' "$L" 2>/dev/null) claim=$([ -f "$L.pausing.6262" ] && echo kept || echo CONSUMED)"
  fi
  rm -f "$L" "$S" "$L".pausing.*

  # an orphaned .pausing.<pid> claim is a candidate; the newest candidate wins, and the
  # losing same-document snapshot is consumed with it (QA cycle 1, CR-8)
  printf '{"task_or_story_directory":"%s","halt_step":4}\n' "$R/doc" > "$S"
  touch -t 202601010000 "$S"
  printf '{"task_or_story_directory":"%s","current_step":6}\n' "$R/doc" > "$L.pausing.4242"
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r '.current_step' "$L")" = "6" ] && [ ! -f "$L.pausing.4242" ] && echo "$OUT" | grep -q "pausing.4242"; then
    pass "[$SH] --restore: newer orphaned claim outranks an older snapshot; the claim is consumed"
  else
    fail "[$SH] --restore: orphaned claim" "rc=$RC lock=$([ -f "$L" ] && jq -c . "$L" || echo absent) claim=$([ -f "$L.pausing.4242" ] && echo kept || echo gone) out=$OUT"
  fi
  if [ ! -f "$S" ] && echo "$OUT" | grep -q "also removed 1 older candidate"; then
    pass "[$SH] --restore: the losing same-document snapshot is consumed too, and named"
  else
    fail "[$SH] --restore: losing candidate consumed" "snapshot=$([ -f "$S" ] && echo kept || echo gone) out=$OUT"
  fi
  rm -f "$L" "$S" "$L".pausing.*

  # GNU-shaped stat on every host (QA cycle 1, CR-1). A shim that behaves like GNU coreutils —
  # `-f` is FILE-SYSTEM mode (prints text, exits 0), `-c %Y` prints the mtime — is put first on
  # PATH. The pre-fix `stat -f %m || stat -c %Y` read text, `[ text -gt n ]` aborted, and the
  # first candidate (the snapshot) won regardless of age: this is the scenario that was red
  # under Linux CI while green on macOS. The shim delegates the real read to the host's stat
  # through an absolute path, so it runs on BSD and GNU hosts alike.
  local SHIM="$R/gnu-shim" REAL_STAT
  REAL_STAT=$(command -v stat)
  mkdir -p "$SHIM"
  cat > "$SHIM/stat" <<SHIMEOF
#!/usr/bin/env bash
case "\$1" in
  -f) echo "  File: \"\$2\"  ID: 0  Namelen: 255  Type: apfs"; exit 0 ;;
  -c) [ "\$2" = "%Y" ] || exit 1; shift 2
      if "$REAL_STAT" -c %Y "\$1" >/dev/null 2>&1; then "$REAL_STAT" -c %Y "\$1"; else "$REAL_STAT" -f %m "\$1"; fi ;;
  *) exec "$REAL_STAT" "\$@" ;;
esac
SHIMEOF
  chmod +x "$SHIM/stat"
  printf '{"task_or_story_directory":"%s","halt_step":4}\n' "$R/doc" > "$S"
  touch -t 202601010000 "$S"
  printf '{"task_or_story_directory":"%s","current_step":6}\n' "$R/doc" > "$L.pausing.7"
  OUT=$(PATH="$SHIM:$PATH" PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r '.current_step' "$L")" = "6" ] && ! echo "$OUT" | grep -q "could not read the mtime"; then
    pass "[$SH] --restore: newest candidate still wins under a GNU-shaped stat (CR-1)"
  else
    fail "[$SH] --restore: GNU-shaped stat" "rc=$RC step=$(jq -r '.current_step' "$L" 2>/dev/null) out=$OUT"
  fi
  rm -f "$L" "$S" "$L".pausing.*
  # …and a stat that yields nothing numeric at all degrades to 0 with a warning, never an abort.
  cat > "$SHIM/stat" <<'SHIMEOF'
#!/usr/bin/env bash
echo "garbage"; exit 0
SHIMEOF
  printf '{"task_or_story_directory":"%s","halt_step":4}\n' "$R/doc" > "$S"
  OUT=$(PATH="$SHIM:$PATH" PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$R/doc" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ -f "$L" ] && echo "$OUT" | grep -q "could not read the mtime"; then
    pass "[$SH] --restore: a non-numeric mtime read is 0 with a warning, and the restore still completes"
  else
    fail "[$SH] --restore: non-numeric mtime guard" "rc=$RC out=$OUT"
  fi
  rm -f "$L" "$S" "$L".pausing.*
}

# ── Scenario 14: the no-lock split ───────────────────────────────────────────
run_no_lock_split() {
  local SH="$1"
  local L="$TMPDIR_TEST/split-$SH.lock" OUT RC
  OUT=$(PIPELINE_LOCK="$L" "$SH" "$SCRIPT" 4 2>&1); RC=$?
  if [ "$RC" -ne 0 ] && [ ! -f "$L" ] && echo "$OUT" | grep -q -- "--restore"; then
    pass "[$SH] <n> with no lock → exit 1, message names --restore, no lock fabricated"
  else
    fail "[$SH] <n> with no lock → exit 1" "rc=$RC out=$OUT"
  fi
  for MODE in "--skill develop" "--skill commit-changes" "--complete"; do
    # MODE is a two-word flag deliberately split into argv.
    # shellcheck disable=SC2086
    PIPELINE_LOCK="$L" "$SH" "$SCRIPT" $MODE >/dev/null 2>&1; RC=$?
    if [ "$RC" -eq 0 ] && [ ! -f "$L" ]; then
      pass "[$SH] $MODE with no lock → exit 0 (standalone sub-skill / clearable lock)"
    else
      fail "[$SH] $MODE with no lock → exit 0" "rc=$RC"
    fi
  done

  # obs #280: --skill with no lock stays exit 0, but says so when a pause or HALT left a
  # snapshot or a claim behind. Its own directory, so no earlier scenario's snapshot leaks in.
  local D="$TMPDIR_TEST/split280-$SH" ERR
  mkdir -p "$D"
  L="$D/develop-pipeline.lock"
  ERR=$(PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --skill finalise 2>&1 >/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ -z "$ERR" ]; then
    pass "[$SH] --skill with no lock, no snapshot, no claim → exit 0, silent (standalone)"
  else
    fail "[$SH] --skill standalone → exit 0, silent" "rc=$RC err=$ERR"
  fi
  echo '{"current_step":7,"halt_step":7,"task_or_story_directory":"docs/x"}' > "$D/develop-pipeline.last-halt.json"
  ERR=$(PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --skill finalise 2>&1 >/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ ! -f "$L" ] && [ -f "$D/develop-pipeline.last-halt.json" ] && echo "$ERR" | grep -q -- "--restore"; then
    pass "[$SH] --skill with no lock + halt snapshot → exit 0, stderr names --restore, snapshot kept"
  else
    fail "[$SH] --skill with no lock + halt snapshot → warns" "rc=$RC err=$ERR"
  fi
  ERR=$(PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --complete 2>&1 >/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ -z "$ERR" ]; then
    pass "[$SH] --complete with no lock + halt snapshot → exit 0, silent"
  else
    fail "[$SH] --complete with no lock + halt snapshot → silent" "rc=$RC err=$ERR"
  fi
  rm -f "$D/develop-pipeline.last-halt.json"
  echo '{"current_step":7}' > "$L.pausing.12345"
  ERR=$(PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --skill finalise 2>&1 >/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ ! -f "$L" ] && echo "$ERR" | grep -q -- "--restore"; then
    pass "[$SH] --skill with no lock + orphaned claim → exit 0, stderr names --restore"
  else
    fail "[$SH] --skill with no lock + orphaned claim → warns" "rc=$RC err=$ERR"
  fi
}

# ── Scenario 15: --complete removes the run's records, in both arms ─────────
# The removal sits before the no-lock exit, so a run with no lock on disk (the checklist
# test's fixture is one) loses its records too. The arm under test is named in each line.
COMPLETE_RECORDS="step4-scope-paths.txt step4-held-paths.txt step4-hold-dir.txt 5c-carry-eligible.txt 5c-carry-classified.txt"
run_complete_records() {
  local SH="$1" ARM D L RC OUT r left
  for ARM in lock no-lock; do
    D="$TMPDIR_TEST/records-$ARM-$SH"
    mkdir -p "$D"
    L="$D/develop-pipeline.lock"
    for r in $COMPLETE_RECORDS keep-me.txt develop-pipeline.last-halt.json; do : > "$D/$r"; done
    [ "$ARM" = lock ] && printf '{"current_step": 8, "story": "demo"}\n' > "$L"
    OUT=$(PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --complete 2>&1); RC=$?
    left=""
    for r in $COMPLETE_RECORDS; do [ -e "$D/$r" ] && left="$left $r"; done
    if [ "$RC" -eq 0 ] && [ ! -f "$L" ] && [ -z "$left" ]; then
      pass "[$SH] --complete ($ARM arm) removes the five records and leaves no lock"
    else
      fail "[$SH] --complete ($ARM arm) removes the five records" "rc=$RC lock=$([ -f "$L" ] && echo present || echo gone) left:${left:- none} out=$OUT"
    fi
    if [ -f "$D/keep-me.txt" ] && [ -f "$D/develop-pipeline.last-halt.json" ]; then
      pass "[$SH] --complete ($ARM arm) keeps an unrelated file and the halt snapshot"
    else
      fail "[$SH] --complete ($ARM arm) keeps unrelated files" "keep-me=$([ -f "$D/keep-me.txt" ] && echo kept || echo removed) snapshot=$([ -f "$D/develop-pipeline.last-halt.json" ] && echo kept || echo removed)"
    fi
    # The hold-dir record is the one pointer to files Step 4 moved aside, and held-paths lists them.
    # --hold-state is the rule, stated once; --complete keeps both records, with a warning, while it
    # reads pending, and removes both, silently, while it reads clear (QA1-2, QA2-1, QA2-2, QA3-1,
    # QA3-2). Each case asserts both modes, so the two cannot drift apart. `unlistable` and
    # `unreadable` need a user whose permissions bind — root reads mode-000 files — so they are
    # skipped as root.
    local HOLD STATE WANT NAMED
    # Restore removes the directory last, so a `missing` one is clear only once every listed path is
    # `back` in the tree: a file, a directory and a link that leads nowhere (task.395 QA-4).
    for HOLD in full unlistable unreadable notdir empty missing back; do
      case "$HOLD" in unlistable|unreadable)
        if [ "$(id -u)" -eq 0 ]; then
          echo "  SKIP  [$SH] --complete ($ARM arm) $HOLD hold record (running as root)"; continue
        fi ;;
      esac
      D="$TMPDIR_TEST/hold-$HOLD-$ARM-$SH"
      mkdir -p "$D/hold"
      L="$D/develop-pipeline.lock"
      case "$HOLD" in full|unlistable|unreadable) : > "$D/hold/held.txt" ;; esac
      case "$HOLD" in missing|back|notdir) rmdir "$D/hold" ;; esac
      [ "$HOLD" = notdir ] && : > "$D/hold"
      # `missing` has all but the last path, so a check that stops at the first one is caught.
      case "$HOLD" in missing|back) : > "$D/held.txt"; ln -s nowhere "$D/link" ;; esac
      [ "$HOLD" = back ] && : > "$D/dir"
      printf '%s\n' "$D/hold" > "$D/step4-hold-dir.txt"
      printf '%s\n' "docs/tasks/task.9.demo" "held.txt" link dir/ > "$D/step4-held-paths.txt"
      [ "$ARM" = lock ] && printf '{"current_step": 8, "story": "demo"}\n' > "$L"
      [ "$HOLD" = unlistable ] && chmod 000 "$D/hold"
      [ "$HOLD" = unreadable ] && chmod 000 "$D/step4-hold-dir.txt"
      STATE=$(cd "$D" && PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --hold-state 2>/dev/null)
      OUT=$(cd "$D" && PIPELINE_LOCK="$L" "$SH" "$SCRIPT" --complete 2>&1 >/dev/null); RC=$?
      [ "$HOLD" = unlistable ] && chmod 755 "$D/hold"
      [ "$HOLD" = unreadable ] && [ -e "$D/step4-hold-dir.txt" ] && chmod 644 "$D/step4-hold-dir.txt"
      case "$HOLD" in
        empty|back) WANT=clear ;;
        *) WANT=pending ;;
      esac
      NAMED="$D/hold"; [ "$HOLD" = unreadable ] && NAMED="$D/step4-hold-dir.txt"
      case "$STATE" in
        "$WANT"|"$WANT: "*) pass "[$SH] --hold-state ($ARM arm) reads $WANT for a $HOLD hold record" ;;
        *) fail "[$SH] --hold-state ($ARM arm) reads $WANT for a $HOLD hold record" "got: $STATE" ;;
      esac
      if [ "$WANT" = pending ]; then
        if [ "$RC" -eq 0 ] && [ ! -f "$L" ] && [ -f "$D/step4-hold-dir.txt" ] && [ -f "$D/step4-held-paths.txt" ] \
           && printf '%s' "$OUT" | grep -qF "$NAMED"; then
          pass "[$SH] --complete ($ARM arm) keeps both hold records for a $HOLD hold record, and says so"
        else
          fail "[$SH] --complete ($ARM arm) keeps both hold records ($HOLD)" "rc=$RC hold-dir=$([ -f "$D/step4-hold-dir.txt" ] && echo kept || echo gone) held-paths=$([ -f "$D/step4-held-paths.txt" ] && echo kept || echo gone) stderr=$OUT"
        fi
      elif [ "$RC" -eq 0 ] && [ ! -f "$L" ] && [ ! -e "$D/step4-hold-dir.txt" ] && [ ! -e "$D/step4-held-paths.txt" ] && [ -z "$OUT" ]; then
        pass "[$SH] --complete ($ARM arm) removes both hold records when the hold dir is $HOLD, silently"
      else
        fail "[$SH] --complete ($ARM arm) removes both hold records ($HOLD)" "rc=$RC hold-dir=$([ -e "$D/step4-hold-dir.txt" ] && echo kept || echo gone) held-paths=$([ -e "$D/step4-held-paths.txt" ] && echo kept || echo gone) stderr=$OUT"
      fi
    done
  done
  # No record at all reads clear; an extra argument is a usage error, never a silent answer.
  D="$TMPDIR_TEST/hold-none-$SH"; mkdir -p "$D"
  STATE=$(PIPELINE_LOCK="$D/develop-pipeline.lock" "$SH" "$SCRIPT" --hold-state); RC=$?
  if [ "$RC" -eq 0 ] && [ "$STATE" = clear ]; then
    pass "[$SH] --hold-state reads clear with no hold record"
  else
    fail "[$SH] --hold-state with no hold record" "rc=$RC out=$STATE"
  fi
  # A directory that has gone with no list of what it held: nobody can say that it is all back.
  printf '%s\n' "$D/gone" > "$D/step4-hold-dir.txt"
  STATE=$(PIPELINE_LOCK="$D/develop-pipeline.lock" "$SH" "$SCRIPT" --hold-state)
  case "$STATE" in
    "pending: $D/gone has gone and "*) pass "[$SH] --hold-state reads pending for a gone hold directory with no list" ;;
    *) fail "[$SH] --hold-state for a gone hold directory with no list" "out=$STATE" ;;
  esac
  # Line 2 says how many lines the list had before this hold; those paths are not asked for. Without a
  # usable number every listed path is (T395-CR5-3).
  printf '%s\n' "docs/tasks/task.9.demo" earlier.txt back.txt > "$D/step4-held-paths.txt"
  : > "$D/back.txt"
  local EARLIER
  for EARLIER in 2 1 "" 2x; do
    printf '%s\n' "$D/gone" "$EARLIER" > "$D/step4-hold-dir.txt"
    WANT="pending: $D/gone has gone, and earlier.txt is not in the tree"
    [ "$EARLIER" = 2 ] && WANT=clear
    STATE=$(cd "$D" && PIPELINE_LOCK="$D/develop-pipeline.lock" "$SH" "$SCRIPT" --hold-state)
    if [ "$STATE" = "$WANT" ]; then
      pass "[$SH] --hold-state skips the paths of an earlier hold (line 2: '$EARLIER')"
    else
      fail "[$SH] --hold-state skips the paths of an earlier hold (line 2: '$EARLIER')" "want: $WANT got: $STATE"
    fi
  done
  rm -f "$D/step4-hold-dir.txt"
  PIPELINE_LOCK="$D/develop-pipeline.lock" "$SH" "$SCRIPT" --hold-state extra >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 1 ]; then
    pass "[$SH] --hold-state with an extra argument is a usage error"
  else
    fail "[$SH] --hold-state with an extra argument" "rc=$RC"
  fi
}

# ── Scenario 16: the PreCompact `paused` mark (2026-11) ──────────────────────
# The hook keeps the lock and marks it `paused`; the session's next lock write clears the
# mark and consumes that pause's snapshot. Every clearing mode, the snapshots a clear must
# NOT consume, and the modes that leave the mark alone.
run_paused_mark_scenarios() {
  local SH="$1"
  local P="$TMPDIR_TEST/paused-$SH"
  mkdir -p "$P/doc" "$P/other" "$P/state"
  local L="$P/state/lock" S="$P/state/last-halt.json" OUT ERR RC BEFORE
  paused_lock() { # $1 = current_step, $2 = doc dir (default $P/doc)
    printf '{"skill":"develop-task","task_or_story_directory":"%s","branch":"feature/x","current_step":%s,"qa_phase":"5b","paused":{"at":"2026-11-10T00:00:00Z","step":%s,"reason":"precompact"}}\n' \
      "${2:-$P/doc}" "$1" "$1" > "$L"
  }
  pause_snapshot() { # $1 = doc dir (default $P/doc)
    printf '{"skill":"develop-task","task_or_story_directory":"%s","current_step":5,"paused_at":"2026-11-10T00:00:00Z","pause_reason":"precompact","halt_step":5}\n' "${1:-$P/doc}" > "$S"
  }
  kept() { jq -c '[.current_step, .branch, .qa_phase, (has("paused"))]' "$L" 2>/dev/null; }

  # 16a. A numeric re-assert (N == current_step) — the Stop hook's — is a no-op advance, and
  # still clears the mark and consumes this pause's snapshot. stdout stays empty.
  paused_lock 5; pause_snapshot
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" 5 2>"$P/err"); RC=$?; ERR=$(cat "$P/err")
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ] && [ ! -f "$S" ] && [ -z "$OUT" ] \
     && grep -q 'paused mark cleared (paused at step 5' <<<"$ERR"; then
    pass "[$SH] paused: a no-op re-assert (5 on a step-5 lock) clears the mark, consumes the pause snapshot, keeps every other field, stdout empty"
  else
    fail "[$SH] paused: no-op re-assert clears the mark" "rc=$RC lock=$(cat "$L") snapshot=$([ -f "$S" ] && echo present || echo gone) out=$OUT err=$ERR"
  fi

  # 16b. A real advance clears it too.
  paused_lock 4; pause_snapshot
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" 5 2>/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ] && [ "$OUT" = "advance-pipeline-lock: step 4 → 5" ] && [ ! -f "$S" ]; then
    pass "[$SH] paused: a real advance (4 → 5) advances and clears the mark"
  else
    fail "[$SH] paused: real advance clears the mark" "rc=$RC lock=$(cat "$L") out=$OUT"
  fi

  # 16c. A QA-loop sub-skill's self-advance advances nothing but clears the mark.
  paused_lock 5; rm -f "$S"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --skill qa-task >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ]; then
    pass "[$SH] paused: --skill qa-task clears the mark, current_step untouched"
  else
    fail "[$SH] paused: --skill qa-task clears the mark" "rc=$RC lock=$(cat "$L")"
  fi

  # 16d. The finalise HOLD exit clears it as well; the lock stays at 7.
  paused_lock 7
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --skill finalise >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[7,"feature/x","5b",false]' ]; then
    pass "[$SH] paused: the finalise HOLD (no --dod) keeps the lock at 7 and clears the mark"
  else
    fail "[$SH] paused: finalise HOLD clears the mark" "rc=$RC lock=$(cat "$L")"
  fi

  # 16e. --clear-pause: clears; an unmarked lock is left byte-identical and silent; no lock
  # is exit 0; a non-object lock is exit 1, untouched.
  paused_lock 3; pause_snapshot
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --clear-pause >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[3,"feature/x","5b",false]' ] && [ ! -f "$S" ]; then
    pass "[$SH] --clear-pause: mark cleared, pause snapshot consumed"
  else
    fail "[$SH] --clear-pause clears the mark" "rc=$RC lock=$(cat "$L")"
  fi
  BEFORE=$(cat "$L")
  ERR=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --clear-pause 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(cat "$L")" = "$BEFORE" ] && [ -z "$ERR" ]; then
    pass "[$SH] --clear-pause on an unmarked lock: byte-identical, silent, exit 0"
  else
    fail "[$SH] --clear-pause on an unmarked lock is a silent no-op" "rc=$RC err=$ERR"
  fi
  PIPELINE_LOCK="$P/state/absent" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --clear-pause >/dev/null 2>&1; RC=$?
  [ "$RC" -eq 0 ] && pass "[$SH] --clear-pause with no lock: exit 0" || fail "[$SH] --clear-pause with no lock exits 0" "rc=$RC"
  printf '[]\n' > "$L"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --clear-pause >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 1 ] && [ "$(cat "$L")" = "[]" ]; then
    pass "[$SH] --clear-pause on a non-object lock: exit 1, untouched"
  else
    fail "[$SH] --clear-pause fails closed on a non-object lock" "rc=$RC lock=$(cat "$L")"
  fi

  # 16f. A clear consumes ONLY this pause's snapshot: a terminal HALT's snapshot for the same
  # document, and a PreCompact snapshot for another document, both stay.
  paused_lock 5
  printf '{"task_or_story_directory":"%s","current_step":4,"halted_at":"t","halt_reason":"x","halt_step":4}\n' "$P/doc" > "$S"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --clear-pause >/dev/null 2>&1
  if [ -f "$S" ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ]; then
    pass "[$SH] clear keeps a terminal HALT snapshot (not this pause's record)"
  else
    fail "[$SH] clear keeps a HALT snapshot" "snapshot=$([ -f "$S" ] && echo kept || echo deleted)"
  fi
  paused_lock 5; pause_snapshot "$P/other"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --clear-pause >/dev/null 2>&1
  if [ -f "$S" ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ]; then
    pass "[$SH] clear keeps a PreCompact snapshot for another document"
  else
    fail "[$SH] clear keeps another document's snapshot" "snapshot=$([ -f "$S" ] && echo kept || echo deleted)"
  fi

  # 16g. --restore <doc> on a present paused lock for that document clears it in place.
  paused_lock 5; pause_snapshot
  OUT=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$P/doc" 2>/dev/null); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ] && [ ! -f "$S" ] \
     && [ "$OUT" = "advance-pipeline-lock: lock present and paused — pause cleared in place at step 5" ]; then
    pass "[$SH] --restore on a paused lock for this document: mark cleared in place, snapshot consumed, says so"
  else
    fail "[$SH] --restore clears a paused lock in place" "rc=$RC out=$OUT lock=$(cat "$L")"
  fi

  # 16h. --restore <other> on a paused lock for <doc>: refused, nothing written.
  paused_lock 5; pause_snapshot; BEFORE=$(cat "$L")
  ERR=$(PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$P/other" 2>&1 >/dev/null); RC=$?
  if [ "$RC" -eq 1 ] && [ "$(cat "$L")" = "$BEFORE" ] && [ -f "$S" ] && grep -q 'is paused for' <<<"$ERR"; then
    pass "[$SH] --restore for another document on a paused lock: exit 1, lock and snapshot untouched"
  else
    fail "[$SH] --restore refuses another document's paused lock" "rc=$RC err=$ERR lock=$(cat "$L")"
  fi

  # 16i. A snapshot that carries `paused` (a HALT snapshotted a still-paused lock) restores
  # without it.
  rm -f "$L"
  printf '{"skill":"develop-task","task_or_story_directory":"%s","branch":"feature/x","current_step":5,"qa_phase":"5b","paused":{"at":"t","step":5,"reason":"precompact"},"halted_at":"t","halt_reason":"x","halt_step":5}\n' "$P/doc" > "$S"
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --restore "$P/doc" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(kept)" = '[5,"feature/x","5b",false]' ]; then
    pass "[$SH] --restore from a snapshot carrying paused: the rebuilt lock has no mark"
  else
    fail "[$SH] --restore strips paused" "rc=$RC lock=$(cat "$L" 2>/dev/null)"
  fi

  # 16j. `--skill commit-changes` parses nothing and leaves the mark (documented).
  paused_lock 5; BEFORE=$(cat "$L")
  PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" --skill commit-changes >/dev/null 2>&1
  if [ "$(cat "$L")" = "$BEFORE" ]; then
    pass "[$SH] --skill commit-changes leaves the mark (it parses nothing)"
  else
    fail "[$SH] --skill commit-changes leaves the lock byte-identical" "$(cat "$L")"
  fi
  rm -f "$L" "$S"
}

# ── 17. task.276 — the DoD-gaps restore guard, --halt, --newest-dod ─────────
# 17a. --restore REFUSES a /finalise DoD-gaps snapshot (halt_step 7 + newest DoD ❌ GAPS) and leaves
#      the snapshot and the lock state untouched (obs #46); --allow-dod-gaps is the one bypass;
#      --restore --which stays unguarded (read-only callers).
# 17b. the guard keys on facts, not on a halt_reason token no writer emits: any reason text refuses.
# 17c. a halt_step 7 snapshot whose newest DoD is not GAPS, and a GAPS DoD under another halt_step,
#      both restore plainly — the guard is the conjunction, never either half.
# 17d. --halt writes the snapshot, removes the lock and the transient test logs, is idempotent, and
#      refuses another document's lock; the snapshot it writes round-trips through --restore.
# 17e. --newest-dod is stem-keyed: a co-located bug's higher-numbered DoD is not the task's.
run_task276_scenarios() {
  local SH="$1" D L S DOC RC OUT
  D="$TMPDIR_TEST/t276-$SH"; mkdir -p "$D/state"
  L="$D/state/lock.json"; S="$D/state/snap.json"
  DOC="$D/task.9.x"; mkdir -p "$DOC"
  adv() { PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" "$@"; }
  printf '**Final Status:** ❌ GAPS\n' > "$DOC/task.9.dod.1.n.md" 2>/dev/null
  # The directory name task.9.x continues the stem "task.9" — the DoD stem the directory name continues.
  printf '{"current_step":7,"task_or_story_directory":"%s","halted_at":"t","halt_reason":"any text at all","halt_step":"7"}\n' "$DOC" > "$S"

  # 17a
  OUT=$(adv --restore "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 1 ] && [ ! -f "$L" ] && [ -f "$S" ] && echo "$OUT" | grep -q 'reenter-qa-after-finalise.sh' && echo "$OUT" | grep -q -- '--allow-dod-gaps'; then
    pass "[$SH] --restore refuses a DoD-gaps snapshot: exit 1, snapshot kept, no lock, both routes named"
  else
    fail "[$SH] --restore refuses a DoD-gaps snapshot" "rc=$RC lock=$([ -f "$L" ] && echo y || echo n) snap=$([ -f "$S" ] && echo y || echo n) out=$OUT"
  fi
  OUT=$(adv --restore --which "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$OUT" = "$S" ]; then
    pass "[$SH] --restore --which stays unguarded on a DoD-gaps snapshot (read-only callers)"
  else
    fail "[$SH] --restore --which unguarded" "rc=$RC out=$OUT"
  fi
  OUT=$(adv --restore --allow-dod-gaps "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r .current_step "$L")" = "7" ] && [ ! -f "$S" ]; then
    pass "[$SH] --restore --allow-dod-gaps restores at step 7 and consumes the snapshot (the document-only route)"
  else
    fail "[$SH] --allow-dod-gaps restores" "rc=$RC out=$OUT"
  fi
  rm -f "$L" "$S"

  # 17c — the guard is a conjunction
  printf '**Final Status:** ✅ PASS\n' > "$DOC/task.9.dod.2.n.md"
  printf '{"current_step":7,"task_or_story_directory":"%s","halt_reason":"r","halt_step":"7"}\n' "$DOC" > "$S"
  OUT=$(adv --restore "$DOC" 2>&1); RC=$?
  [ "$RC" -eq 0 ] && [ -f "$L" ] && pass "[$SH] halt_step 7 with a newest DoD that is not GAPS restores plainly" \
    || fail "[$SH] halt_step 7, DoD not GAPS" "rc=$RC out=$OUT"
  rm -f "$L" "$S" "$DOC/task.9.dod.2.n.md"
  printf '{"current_step":5,"task_or_story_directory":"%s","halt_reason":"r","halt_step":"5"}\n' "$DOC" > "$S"
  OUT=$(adv --restore "$DOC" 2>&1); RC=$?
  [ "$RC" -eq 0 ] && [ -f "$L" ] && pass "[$SH] a GAPS DoD under halt_step 5 restores plainly (step-5 snapshots are unaffected)" \
    || fail "[$SH] halt_step 5 with a GAPS DoD" "rc=$RC out=$OUT"
  rm -f "$L" "$S"

  # 17d — --halt
  printf '{"current_step":6,"skill":"develop-task","task_or_story_directory":"%s"}\n' "$DOC" > "$L"
  : > "$D/state/test-output-a.log"
  OUT=$(adv --halt --reason "escalated: loop limit" "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ ! -f "$L" ] && [ ! -f "$D/state/test-output-a.log" ] \
     && [ "$(jq -r .halt_reason "$S")" = "escalated: loop limit" ] && [ "$(jq -r .halt_step "$S")" = "6" ] \
     && [ "$(jq -r .skill "$S")" = "develop-task" ]; then
    pass "[$SH] --halt writes the snapshot (reason, step from the lock, lock fields kept), removes the lock and the test logs"
  else
    fail "[$SH] --halt" "rc=$RC out=$OUT"
  fi
  OUT=$(adv --halt --reason "again" "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r .halt_reason "$S")" = "escalated: loop limit" ] && echo "$OUT" | grep -q 'already halted'; then
    pass "[$SH] --halt is idempotent: the second call exits 0 and leaves the first snapshot alone"
  else
    fail "[$SH] --halt idempotent" "rc=$RC out=$OUT"
  fi
  OUT=$(adv --restore "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -r .current_step "$L")" = "6" ] && [ "$(jq -r 'has("halt_reason")' "$L")" = "false" ]; then
    pass "[$SH] the snapshot --halt writes round-trips through --restore (step 6, halt fields stripped)"
  else
    fail "[$SH] --halt snapshot round-trips" "rc=$RC out=$OUT $(cat "$L" 2>/dev/null)"
  fi
  rm -f "$L" "$S"
  printf '{"current_step":4,"task_or_story_directory":"%s/other"}\n' "$D" > "$L"
  OUT=$(adv --halt --reason r "$DOC" 2>&1); RC=$?
  if [ "$RC" -eq 1 ] && [ -f "$L" ] && [ ! -f "$S" ]; then
    pass "[$SH] --halt refuses another document's lock: nothing halted, lock kept, no snapshot"
  else
    fail "[$SH] --halt other document" "rc=$RC out=$OUT"
  fi
  rm -f "$L" "$S"
  OUT=$(adv --halt --reason r "$DOC" 2>&1); RC=$?
  [ "$RC" -eq 1 ] && pass "[$SH] --halt with no lock and no snapshot exits 1 (nothing to halt)" || fail "[$SH] --halt nothing" "rc=$RC out=$OUT"
  adv --halt "$DOC" >/dev/null 2>&1; RC=$?
  [ "$RC" -eq 1 ] && pass "[$SH] --halt without --reason is a usage error (exit 1, this script's usage code)" || fail "[$SH] --halt no reason" "rc=$RC"
  adv --halt --reason r --step 9 "$DOC" >/dev/null 2>&1; RC=$?
  [ "$RC" -eq 1 ] && pass "[$SH] --halt --step 9 is refused" || fail "[$SH] --halt bad step" "rc=$RC"

  # 17e — --newest-dod is stem-keyed
  local E="$D/task.42.y"; mkdir -p "$E"
  : > "$E/task.42.dod.1.a.md"; : > "$E/task.42.dod.2.b.md"; : > "$E/task.42.bug.1.dod.9.c.md"; : > "$E/task.420.dod.7.d.md"
  OUT=$(adv --newest-dod "$E")
  [ "$OUT" = "$E/task.42.dod.2.b.md" ] && pass "[$SH] --newest-dod: the task's own newest DoD, not a co-located bug's or task.420's" \
    || fail "[$SH] --newest-dod stem" "got $OUT"
  OUT=$(adv --newest-dod "$D/does-not-exist"); [ -z "$OUT" ] && pass "[$SH] --newest-dod on a missing directory prints nothing" || fail "[$SH] --newest-dod missing" "got $OUT"
}

# ── 18. task 323 — what makes a skill-load record invalid ───────────────────────
# skill-resolution.js `check` records `skill_loads.<name>`; `loaded` reads it. Three lock writes
# make a record stale: a cleared pause keeps its time as `last_pause_at`; a --restore from a
# snapshot drops `skill_loads` (a new session); a finalise hold on a DoD that was read and is not
# accepted drops `skill_loads.finalise` (the next finalise run needs its own load).
run_task323_scenarios() {
  local SH="$1" D L S DOC RC
  D="$TMPDIR_TEST/t323-$SH"; mkdir -p "$D/state"
  L="$D/state/lock.json"; S="$D/state/snap.json"
  DOC="$D/task.5.x"; mkdir -p "$DOC"
  adv() { PIPELINE_LOCK="$L" PIPELINE_HALT_SNAPSHOT="$S" "$SH" "$SCRIPT" "$@"; }
  loads='{"finalise":{"at":"2026-11-10T00:00:05Z","reason":"repo"},"qa-task":{"at":"2026-11-10T00:00:05Z","reason":"repo"}}'

  # 18a. clear_pause keeps the pause's time.
  printf '{"task_or_story_directory":"%s","current_step":5,"skill_loads":%s,"paused":{"at":"2026-11-10T00:00:09Z","step":5,"reason":"precompact"}}\n' "$DOC" "$loads" > "$L"
  adv --clear-pause >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[has("paused"), .last_pause_at, (.skill_loads | keys)]' "$L")" = '[false,"2026-11-10T00:00:09Z",["finalise","qa-task"]]' ]; then
    pass "[$SH] t323: --clear-pause keeps the pause's time as last_pause_at and leaves skill_loads for loaded to judge"
  else
    fail "[$SH] t323: clear_pause keeps last_pause_at" "rc=$RC lock=$(jq -c . "$L" 2>/dev/null)"
  fi

  # 18a2. A mark with no `at` stamps the moment it is cleared — never null, which every earlier
  # load would pass, and never the older pause it replaces (QA cycle 1, T323-QA-3).
  printf '{"task_or_story_directory":"%s","current_step":5,"skill_loads":%s,"last_pause_at":"2026-11-10T00:00:01Z","paused":{"step":5,"reason":"precompact"}}\n' "$DOC" "$loads" > "$L"
  BEFORE=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  adv --clear-pause >/dev/null 2>&1; RC=$?
  GOT=$(jq -r '.last_pause_at // "null"' "$L" 2>/dev/null)
  if [ "$RC" -eq 0 ] && [ "$(jq -r 'has("paused")' "$L")" = false ] \
     && printf '%s' "$GOT" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$' \
     && ! [[ "$GOT" < "$BEFORE" ]]; then
    pass "[$SH] t323: a paused mark with no at stamps the clear time as last_pause_at"
  else
    fail "[$SH] t323: no-at mark stamps the clear time" "rc=$RC last_pause_at=$GOT before=$BEFORE"
  fi

  # 18b. --restore from a snapshot drops skill_loads.
  rm -f "$L"
  printf '{"task_or_story_directory":"%s","current_step":5,"skill_loads":%s,"halted_at":"t","halt_reason":"loop-limit","halt_step":"5"}\n' "$DOC" "$loads" > "$S"
  adv --restore "$DOC" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[has("skill_loads"), .current_step]' "$L")" = '[false,5]' ]; then
    pass "[$SH] t323: --restore from a snapshot drops skill_loads (the session is a new one)"
  else
    fail "[$SH] t323: restore drops skill_loads" "rc=$RC lock=$(jq -c . "$L" 2>/dev/null)"
  fi

  # 18c. A finalise hold on a DoD that reads not-accepted drops only the finalise record.
  printf '**Final Status:** ❌ GAPS\n' > "$DOC/task.5.dod.1.n.md"
  printf '{"task_or_story_directory":"%s","current_step":7,"skill_loads":%s}\n' "$DOC" "$loads" > "$L"
  adv --skill finalise --dod "$DOC/task.5.dod.1.n.md" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[.current_step, (.skill_loads | keys)]' "$L")" = '[7,["qa-task"]]' ]; then
    pass "[$SH] t323: a finalise hold on a gaps DoD drops skill_loads.finalise, holds at 7, keeps the other records"
  else
    fail "[$SH] t323: gaps hold drops the finalise record" "rc=$RC lock=$(jq -c . "$L" 2>/dev/null)"
  fi

  # 18d. The other hold arms say nothing about a run: the record stays.
  for arm in none empty missing; do
    printf '{"task_or_story_directory":"%s","current_step":7,"skill_loads":%s}\n' "$DOC" "$loads" > "$L"
    case $arm in
      none) adv --skill finalise 2>"$D/err" >/dev/null ;;
      empty) adv --skill finalise --dod "" 2>"$D/err" >/dev/null ;;
      missing) adv --skill finalise --dod "$DOC/no-such-dod.md" 2>"$D/err" >/dev/null ;;
    esac
    # Anti-vacuity: the hold ran (its own stderr line), so "kept" is the hold keeping it.
    if grep -q 'finalise not accepted' "$D/err" \
       && [ "$(jq -c '[.current_step, (.skill_loads | keys)]' "$L")" = '[7,["finalise","qa-task"]]' ]; then
      pass "[$SH] t323: a finalise hold with $arm --dod keeps skill_loads.finalise"
    else
      fail "[$SH] t323: $arm-arm hold keeps the record" "lock=$(jq -c . "$L" 2>/dev/null)"
    fi
  done

  # 18e. An accepted advance keeps it.
  printf '**Final Status:** ✅ ACCEPTED\n' > "$DOC/task.5.dod.2.n.md"
  printf '{"task_or_story_directory":"%s","current_step":7,"skill_loads":%s}\n' "$DOC" "$loads" > "$L"
  adv --skill finalise --dod "$DOC/task.5.dod.2.n.md" >/dev/null 2>&1; RC=$?
  if [ "$RC" -eq 0 ] && [ "$(jq -c '[.current_step, (.skill_loads | keys)]' "$L")" = '[8,["finalise","qa-task"]]' ]; then
    pass "[$SH] t323: an accepted finalise advance moves to 8 and keeps skill_loads.finalise"
  else
    fail "[$SH] t323: accepted advance keeps the record" "rc=$RC lock=$(jq -c . "$L" 2>/dev/null)"
  fi
}

run_restore_scenarios bash
run_no_lock_split bash
run_complete_records bash
run_paused_mark_scenarios bash
run_task276_scenarios bash
run_task323_scenarios bash
if command -v zsh >/dev/null 2>&1; then
  run_restore_scenarios zsh
  run_no_lock_split zsh
  run_complete_records zsh
  run_paused_mark_scenarios zsh
  run_task276_scenarios zsh
  run_task323_scenarios zsh
else
  echo "  SKIP  zsh interpreter pass for scenarios 13-16 (zsh not on this host)"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
undefined_commands_check || FAIL=$((FAIL + 1))
echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1

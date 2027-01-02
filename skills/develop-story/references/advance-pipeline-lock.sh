#!/usr/bin/env bash
# AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/advance-pipeline-lock.sh. Regenerate via `npm run bundle`.
# advance-pipeline-lock.sh — single-source lock advancer for develop-{story,task} pipelines.
#
# Replaces the inline jq snippet that was duplicated across SKILL.md, on-stop.sh,
# step-N reference docs, and per-step orchestrator instructions. Centralising the
# advance logic enables:
#   • Sub-skill self-advance — each sub-skill calls this on successful completion
#   • Stop hook (on-stop.sh) — fallback advance instruction in block reason
#   • Orchestrator manual advance — same command, no jq one-liner to typo
#
# All paths share the same idempotency + safety semantics.
#
# Usage:
#   advance-pipeline-lock.sh <next_step_number>     # advance to specific step (1..8)
#   advance-pipeline-lock.sh --complete             # remove lock (Step 8's Completion Checklist passed),
#                                                   # and the run's records beside it: step4-scope-paths.txt,
#                                                   # step4-held-paths.txt, step4-hold-dir.txt,
#                                                   # 5c-carry-eligible.txt, 5c-carry-classified.txt (task 227);
#                                                   # the two hold records are kept, with a warning,
#                                                   # while --hold-state reads pending
#   advance-pipeline-lock.sh --hold-state           # print `clear` or `pending: <why>` for Step 4's hold
#                                                   # records; read-only. Step 8 refuses on pending (QA3-1)
#   advance-pipeline-lock.sh --skill <skill-name>   # advance based on sub-skill that just returned
#   advance-pipeline-lock.sh --skill finalise --dod <dod-path>
#                                                   # finalise advances only on an ACCEPTED DoD (task 222)
#   advance-pipeline-lock.sh --restore <doc-dir>    # rebuild the lock from the halt snapshot or an
#                                                   # orphaned PreCompact claim (task.124, Phase 4);
#                                                   # on a present lock the PreCompact hook marked
#                                                   # paused, clear the mark in place
#   advance-pipeline-lock.sh --clear-pause          # drop the PreCompact `paused` mark, if any
#
# The `paused` mark (2026-11). The PreCompact hook no longer removes the lock: it marks it
# `paused: {at, step, reason: "precompact"}` and leaves a snapshot. Claude Code carries the
# same session on after a compaction, and the removed lock left that session with every
# helper and the Stop hook inert until someone ran --restore by hand (obs #123, #275; three
# times in one consumer run on 2026-11-10). The mark is cleared by the next lock write of
# the session that carries on — automatically, because agents do not run recovery steps:
#   • a numeric advance and a `--skill` advance, INCLUDING the idempotent no-op and the
#     finalise HOLD (the Stop hook's re-assert is a no-op advance, and it is the most likely
#     first call after a compaction), and the qa-story|qa-task|qa-fix|review-pr no-ops;
#   • `--clear-pause`, which set-qa-phase.sh and set-waiting-on.sh call before their writes;
#   • `--restore <doc-dir>` on a present paused lock for that document.
# Clearing also CONSUMES this pause's snapshot (last-halt.json with pause_reason
# "precompact" for the lock's own document): the lock is the record again, and a snapshot
# that outlives its run is offered as a resume for merged work (obs #88). Read-only modes
# (--paused-here, --hold-state, --restore --which) and `--skill commit-changes` (which
# parses nothing) leave the mark alone. While the mark is set the Stop hook allows a stop.
# Clearing keeps the pause's time as `last_pause_at`, and a `--restore` from a snapshot drops
# `skill_loads`: skill-resolution.js `loaded` treats a load recorded before either as not made
# (task 323). A finalise hold on a DoD that reads not-accepted drops `skill_loads.finalise`.
#
# Behaviour:
#   • No lock file  → depends on the mode, and the split is deliberate (task.124):
#       <n>          → exit 1, message names --restore. A numeric advance is only ever issued
#                      by an orchestrator that believes a pipeline is running; an exit-0
#                      silence here hid a whole session in which every advance and the Stop
#                      hook were inert after a PreCompact pause removed the lock (obs #123).
#       --skill      → exit 0, silent noop. The self-advance is the last action of nine
#                      sub-skills that legitimately run outside any pipeline (a standalone
#                      /review-task is one).
#       --complete   → exit 0. It must stay able to clear a corrupt or absent lock. It removes
#                      the five run records in this arm too, before the exit (task 227), except the
#                      two hold records while --hold-state reads pending.
#       --hold-state → exit 0, reads no lock.
#       --restore    → rebuilds the lock (below).
#   • jq missing    → exit 0, warn to stderr (degraded mode, same as on-stop.sh). Exempt:
#                     --complete and --skill commit-changes parse nothing and run first,
#                     so the lock's one terminal remover works without jq (task 161)
#   • lock that is not a JSON OBJECT (empty, whitespace-only, bare null/array/
#                     scalar, or malformed) → exit 1, lock untouched, no success
#                     line. Applies to every path that reads or writes the lock
#                     JSON; --complete is exempt so a corrupt lock stays clearable.
#   • next <= current → exit 0, idempotent noop (already advanced)
#   • next > current  → atomic write via mktemp + mv, print confirmation to stdout
#
# Skill→next-step mapping (--skill mode). Only unambiguous transitions advance;
# qa-story/qa-fix/review-pr are noops because Steps 5–6 form an iterative loop
# the orchestrator must manage explicitly.
#
#   create-branch   → 2   (Step 1 done)
#   review-story    → 3   (Step 2 done)
#   review-task     → 3
#   develop         → 4   (Step 3 done)
#   create-pr       → 5   (Step 4 done)
#   qa-story        → noop (loop)
#   qa-task         → noop (loop)
#   qa-fix          → noop (loop)
#   review-pr       → noop (loop — Step 5c, the loop's exit gate)
#   finalise        → 8   (Step 7 done) — only with --dod naming a DoD that reads
#                     `**Final Status:** ✅ ACCEPTED`. No --dod, a missing file, a GAPS or an
#                     unfilled status HOLDS the lock, prints `finalise not accepted (<reason>)`
#                     to stderr and exits 0: a gaps halt is not "Step 7 done", and a resume
#                     that read 8 skipped Step 7 (task 222, obs #79). Exit 0 because a
#                     self-advance never fails its sub-skill; an unproven acceptance fails
#                     toward re-running /finalise, never toward skipping it.
#   commit-changes  → noop at every step, the Step 8 commit included (task 161);
#                     --complete, after Step 8's Completion Checklist, is the one terminal remover
#
# --restore <doc-dir> (task.124, Phase 4). The ONE restore path — grant-qa-cycles.sh
# used to carry its own (task.123) and now calls this. A terminal HALT REMOVES the lock
# and leaves a superset of it behind; so did the PreCompact hook until 2026-11 (it now
# keeps the lock, marked `paused`, see above), and its leftovers can still be on disk:
#   • .claude/state/develop-pipeline.last-halt.json — written by a terminal HALT
#     (halted_at / halt_reason / halt_step) or by the PreCompact hook
#     (paused_at / pause_reason), and, before this task, never consumed;
#   • .claude/state/develop-pipeline.lock.pausing.<pid> — an orphaned claim, the lock
#     byte for byte, left by a PreCompact hook of the previous revision killed between
#     its rename and its snapshot. The current hook writes none.
# A session that CONTINUES IN PLACE after a HALT — rather than re-invoking the skill,
# whose Step 1 is the lock's only ordinary writer — had no step that put the lock back.
#   • lock present and marked `paused` for <doc-dir> → the mark is cleared in place and
#                                       this pause's snapshot consumed; exit 0, prints
#                                       `advance-pipeline-lock: lock present and paused — pause
#                                       cleared in place at step N`. A paused lock for ANOTHER
#                                       document → exit 1, nothing written.
#   • lock present                    → exit 0, noop ("lock present — nothing to restore")
#   • no candidate at either path     → exit 1, names both paths
#   • every candidate is for another document (its task_or_story_directory, canonicalised,
#     is not <doc-dir>, canonicalised; an ABSENT directory is not a match — it is refused,
#     see the legacy bullet below)    → exit 1, nothing written, the candidate is left alone
#   • otherwise → of the candidates for this document, the NEWEST by mtime wins (the
#     detector's rule, task.120 bug.5); the lock is rebuilt from it with current_step =
#     halt_step (fallback: its own current_step), the five halt/pause fields AND any
#     `waiting_on` stripped (a rebuilt lock waits on nothing this session dispatched), via
#     mktemp + mv; the source is DELETED — a snapshot that outlives its run is offered as a
#     resume for merged work (obs #88), so the restore consumes it — and so is every OTHER
#     candidate for this document (an older snapshot losing to a newer claim); prints
#     `advance-pipeline-lock: lock restored from <source> at step N`
#   • mtimes are read GNU-form first (`stat -c %Y`), BSD-form second (`stat -f %m`), and a
#     non-numeric read is 0 with a warning — `stat -f` is filesystem mode on GNU coreutils,
#     which made the first candidate win unconditionally on Linux (task.124 QA cycle 1, CR-1)
#   • a candidate with NO task_or_story_directory (the pre-task.123 shape) is REFUSED with
#     "legacy-snapshot" unless --accept-legacy is passed: it can belong to any document, and
#     a match by absence is the guess this mode exists to remove (task.130, PR #436 review
#     CR-5). Under the flag the rebuilt lock is STAMPED with <doc-dir> as passed, so every
#     snapshot derived from it is a matched candidate and the flag is needed once; a present
#     task_or_story_directory is never overwritten (task.130 5c CR-1). A directory-matched
#     candidate outranks a legacy one whatever their mtimes, and the --accept-legacy advice
#     prints only when nothing restores. Step 8 deletes such a snapshot when it is the sole
#     candidate on disk.
#   • the rebuilt lock drops `paused` too: a HALT snapshot taken from a paused lock carries it.
#   • --restore --which <doc-dir>: print the path --restore WOULD consume and exit 0, with
#     no writes and nothing consumed; exit 1 (same stderr) when nothing is usable. This is
#     the same selection function, not a re-derivation — grant-qa-cycles.sh reads its
#     never-lower guard from this path, so the guard and the restore cannot disagree about
#     which candidate is live (task.130; task.124 QA cycle 1, CR-5).
#   • --paused-here: read-only. With no lock, print the halt snapshot or orphaned claim whose
#     `branch` is the current branch (the snapshot first), and nothing when there is none; with a lock,
#     print nothing. Always exit 0. It answers "was a pipeline on THIS branch paused or halted?",
#     which set-qa-phase.sh and set-waiting-on.sh ask before treating a missing lock as a
#     standalone run: after a compaction the summary carried the pre-pause lock state, the
#     session never ran --restore, and both helpers no-oped silently until Step 7 (obs #275).
#     Keyed on the branch because a snapshot persists by design after a terminal HALT: a
#     snapshot for another branch is a finished run, not this one.
#
# Exit codes: 0 on every safe path listed above; 1 on argument error, a numeric advance
# with no lock, a --restore with nothing usable, a non-object lock, or a jq failure.

set -uo pipefail

LOCK="${PIPELINE_LOCK:-.claude/state/develop-pipeline.lock}"

SNAPSHOT="${PIPELINE_HALT_SNAPSHOT:-$(dirname "$LOCK")/develop-pipeline.last-halt.json}"

usage() {
  cat <<USAGE >&2
Usage:
  $0 <next_step_number>     # 1..8
  $0 --complete             # remove lock (Step 8's Completion Checklist passed)
                            #   and the run's records beside it: step4-scope-paths.txt,
                            #   step4-held-paths.txt, step4-hold-dir.txt,
                            #   5c-carry-eligible.txt, 5c-carry-classified.txt
                            #   (the two hold records are kept while --hold-state reads pending)
  $0 --hold-state           # print clear or pending: <why> for Step 4's hold records (read-only)
  $0 --skill <skill-name>   # advance based on returning sub-skill name
  $0 --skill finalise --dod <dod-path>
                            # advance to 8 only when the DoD reads **Final Status:** ✅ ACCEPTED
  $0 --paused-here          # print a halt snapshot / claim for the current branch, if any
  $0 --clear-pause          # drop the PreCompact hook's paused mark from the lock, if any
  $0 --restore [--which] [--accept-legacy] [--allow-dod-gaps] <doc-dir>
                            # rebuild the lock from the halt snapshot / orphaned claim
                            #   --which: print the candidate --restore would consume; no writes
                            #   --accept-legacy: accept a snapshot with no task_or_story_directory
                            #   --allow-dod-gaps: restore a /finalise DoD-gaps halt (halt_step 7,
                            #     newest DoD ❌ GAPS), which is otherwise refused: the re-entry
                            #     script is the door for a CODE fix; this flag is the document-only
                            #     route to step 7 (task.276)
                            #   (flags go BEFORE <doc-dir>; exactly one <doc-dir>)
  $0 --halt --reason <text> [--step <n>] <doc-dir>
                            # a terminal HALT in one call: write the halt snapshot, remove the lock
                            #   and the transient test logs. Idempotent: a second call finds the
                            #   snapshot and the absent lock and exits 0 (task.276)
  $0 --newest-dod <doc-dir> # print the work item's newest DoD file (read-only; empty when none)
USAGE
  exit 1
}

[ $# -ge 1 ] || usage

if [ "$1" = "--paused-here" ]; then
  [ $# -eq 1 ] || usage
  [ -f "$LOCK" ] && exit 0
  command -v jq >/dev/null 2>&1 || exit 0
  HERE=$(git branch --show-current 2>/dev/null)
  [ -n "$HERE" ] || exit 0
  # `find`, not a glob, for the same zsh nomatch reason as choose_candidate below.
  { [ -f "$SNAPSHOT" ] && printf '%s\n' "$SNAPSHOT"
    find "$(dirname "$LOCK")" -maxdepth 1 -name "$(basename "$LOCK").pausing.*" -type f 2>/dev/null; } |
    while IFS= read -r c; do
      [ "$(jq -r 'if type == "object" then (.branch // "") else "" end' "$c" 2>/dev/null)" = "$HERE" ] && printf '%s\n' "$c"
    done | head -1
  exit 0
fi

# --complete clears the run's records with the lock, in BOTH arms: here, before the no-lock exit
# below, so a run with no lock on disk loses them too (task 227). Step 4's three records and 5c's
# two carry records used to be removed by `rm -f` lines in Step 8's Completion Checklist block; a
# host that cannot inspect an `rm` inside a wrapped script refuses the whole block, so the checks
# and this call never ran (obs #87). Literal names in the lock's own directory — no glob, no path
# from outside. A record left behind is read as current by the next run in this checkout
# (task.147 QA-2, CR-7; task.173 QA-3, CR-1).
# One exception: the two hold records, while hold_state (below) reads pending.
#
# The hold-record rule, stated once (task 227, QA3-1). Step 4's Pre-flight Guard moves files to a
# hold directory, names it in step4-hold-dir.txt and lists what it moved in step4-held-paths.txt;
# Restore Held Files deletes the first. The two are the only pointer to those files, so they are
# "pending" while the named directory holds files, or while the record or the directory cannot be
# read, because "empty" must be seen, never assumed (QA2-2, QA3-2). Restore removes the directory
# last, so one that has gone is "pending" until each path this hold listed is back in the tree, the
# rule Restore itself stops by (task.395 QA-4). A record that is absent or empty is "clear".
# --complete keeps both records while pending (QA1-2, QA2-1). Step 8's Completion Checklist reads the same answer through --hold-state
# and refuses to finish, so the check and the removal cannot disagree. They did disagree for one
# cycle, when each carried its own copy of the rule.
hold_state() {
  local rec="$1" dir earlier listing held p
  [ -e "$rec" ] || { echo clear; return; }
  dir=$(cat "$rec" 2>/dev/null) || { echo "pending: $rec cannot be read"; return; }
  # Line 2: how many lines the list had before this hold. Without one, only the work item is skipped.
  { IFS= read -r dir; IFS= read -r earlier; } <<<"$dir" || true
  case "$earlier" in ''|*[!0-9]*) earlier=1 ;; esac
  [ -n "$dir" ] || { echo clear; return; }
  if [ ! -e "$dir" ]; then
    held="$(dirname "$rec")/step4-held-paths.txt"
    listing=$(cat "$held" 2>/dev/null) || { echo "pending: $dir has gone and $held cannot be read"; return; }
    while IFS= read -r p; do
      p="${p%/}"
      [ -z "$p" ] || [ -e "$p" ] || [ -L "$p" ] \
        || { echo "pending: $dir has gone, and $p is not in the tree"; return; }
    done < <(tail -n "+$((earlier + 1))" <<<"$listing")
    echo clear
    return
  fi
  [ -d "$dir" ] || { echo "pending: $dir is not a directory"; return; }
  listing=$(ls -A "$dir" 2>/dev/null) || { echo "pending: $dir cannot be listed"; return; }
  [ -z "$listing" ] || { echo "pending: $dir still holds files Step 4 moved aside"; return; }
  echo clear
}

if [ "$1" = "--hold-state" ]; then
  [ $# -eq 1 ] || usage
  hold_state "$(dirname "$LOCK")/step4-hold-dir.txt"
  exit 0
fi

# newest_dod DOC_DIR → the path of the work item's newest DoD file, empty (exit 1) when it has none.
# The ONE derivation of "the work item's DoD": --restore's DoD-gaps guard and
# reenter-qa-after-finalise.sh (through --newest-dod) both read it, so the guard and the re-entry
# cannot disagree about which halt is a DoD-gaps halt (task.276; the re-entry script's own copy of
# this was the first definition, task.170 QA cycles 1-3).
# Keyed on the work item's own STEM, never the directory: a co-located bug writes its own
# {bug-prefix}.dod.{N}.*.md beside the parent's, and a directory-wide pattern read a higher-numbered
# bug DoD as the task's verdict. The stem is READ from the DoD files themselves rather than parsed
# from the directory name (a regex over the name has to know every numbering shape): a DoD's stem is
# the text before its first .dod.; it is the work item's when the directory name continues it with a
# "." — so task.42 never matches task.420.*, and a co-located bug's stem (task.42.bug.3) is never one
# the parent's directory name continues. The longest such stem wins.
newest_dod() {
  local doc_dir="${1%/}" stem f b p
  [ -d "$doc_dir" ] || return 1
  stem=$(find "$doc_dir" -maxdepth 1 -type f -name '*.dod.*.md' 2>/dev/null | while IFS= read -r f; do
    b=${f##*/}; p=${b%%.dod.*}
    # The leading ( is load-bearing: bash 3.2 (macOS /bin/bash) cannot parse an unparenthesised
    # case pattern inside $(...) and fails at ";;" (task.170 finalise, DoD gap 1).
    case "$(basename "$doc_dir")." in ("$p".*) printf '%s\n' "$p" ;; esac
  done | awk '{ print length, $0 }' | sort -rn | head -1 | cut -d' ' -f2-)
  [ -n "$stem" ] || return 1
  find "$doc_dir" -maxdepth 1 -type f -name "${stem}.dod.*.md" 2>/dev/null \
    | sed -nE 's/^(.*\.dod\.)([0-9]+)(\..*)$/\2 \1\2\3/p' | sort -n | tail -1 | cut -d' ' -f2-
}

if [ "$1" = "--newest-dod" ]; then
  [ $# -eq 2 ] || usage
  newest_dod "$2"
  exit 0
fi

if [ "$1" = "--complete" ]; then
  STATE_DIR=$(dirname "$LOCK")
  rm -f "$STATE_DIR/step4-scope-paths.txt" "$STATE_DIR/5c-carry-eligible.txt" "$STATE_DIR/5c-carry-classified.txt"
  HOLD_STATE=$(hold_state "$STATE_DIR/step4-hold-dir.txt")
  if [ "$HOLD_STATE" = clear ]; then
    rm -f "$STATE_DIR/step4-hold-dir.txt" "$STATE_DIR/step4-held-paths.txt"
  else
    echo "advance-pipeline-lock: kept $STATE_DIR/step4-hold-dir.txt and step4-held-paths.txt — ${HOLD_STATE#pending: }; restore the held files (develop-pipeline-step-4-create-pr.md, Restore Held Files) before removing the records" >&2
  fi
fi

# The no-lock behaviour is decided PER MODE below, not here. A single `|| exit 0`
# ahead of the parse was the silent no-op that made every numeric advance and the
# Stop hook inert for a whole session after a PreCompact pause (task.124, obs #123).
if [ ! -f "$LOCK" ]; then
  case "$1" in
    --restore) ;;                       # the one mode that exists FOR a missing lock
    --halt) ;;                          # idempotent: a second call finds no lock and a snapshot (task.276)
    --skill)
      # Exit 0 either way: a standalone sub-skill run has no lock and must not fail. But a
      # halt snapshot or an orphaned claim on disk means a pipeline WAS running and a pause
      # or HALT removed its lock, and a silent exit here left Steps 7–8 unguarded for a whole
      # session with nothing said (task.186, obs #280). Say which case this is.
      if [ -f "$SNAPSHOT" ] || [ -n "$(find "$(dirname "$LOCK")" -maxdepth 1 -name "$(basename "$LOCK").pausing.*" -type f 2>/dev/null)" ]; then
        echo "advance-pipeline-lock: no lock at '$LOCK', but a halt snapshot or orphaned claim exists — a pipeline was paused or halted. If this sub-skill is a pipeline step, rebuild the lock first: advance-pipeline-lock.sh --restore <doc-dir>" >&2
      fi
      exit 0 ;;
    --complete) exit 0 ;;               # clearable lock
    --clear-pause) exit 0 ;;            # no lock, no mark
    --help|-h) usage ;;
    *)
      echo "advance-pipeline-lock: no lock at '$LOCK' — nothing to advance to step '$1'. If this session is continuing after a PreCompact pause or a HALT, rebuild the lock first: advance-pipeline-lock.sh --restore <doc-dir>" >&2
      exit 1
      ;;
  esac
fi

# The two modes that never parse the lock run BEFORE the jq gate. `--complete` is the lock's
# one terminal remover (task 161): Step 8's Completion Checklist runs it and then asserts the
# lock is gone, so on a host without jq a gated --complete would leave the lock forever, fail
# check 1 on every run and collide with the next run's Step 1 (task.161 QA cycle 1, CR-1).
# `--skill commit-changes` removes nothing at any step, so it needs neither jq nor a parsable
# lock; running it through the parse made a no-op call exit 1 on a corrupt lock (CR-3).
case "$1" in
  --halt)
    # Unlike every other mode, a missing jq is an ERROR here, not a silent exit 0: this mode's whole
    # job is a snapshot nobody can rebuild by hand, and a "halted" the caller believes while no
    # snapshot exists is the defect it was written to end (task.276, obs #49).
    command -v jq >/dev/null 2>&1 || { echo "advance-pipeline-lock: --halt needs jq to write the snapshot; the lock was NOT removed" >&2; exit 1; }
    ;;
  --complete)
    rm -f "$LOCK"
    echo "advance-pipeline-lock: pipeline complete, lock removed"
    exit 0
    ;;
  --skill)
    if [ "${2:-}" = "commit-changes" ]; then
      # commit-changes is the ONLY pipeline sub-skill invoked at more than one step: Step 4
      # (create-pr commits code before opening the PR), Steps 5–6 (each qa-fix cycle), Step 8
      # (the final commit) and any HALT commit. None of them ends the run, so none removes the
      # lock. Step 8 still has a push, Cleanup and a blocking Completion Checklist after its
      # commit; removing the lock here left all three with no resume record, a Step 8 HALT with
      # no snapshot, and the Stop hook with nothing to guard (task 161; the removal came in
      # a284dfdd). `--complete`, run by Step 8 once checks 2–5 pass, is the one terminal remover.
      echo "advance-pipeline-lock: commit-changes — lock preserved (--complete ends the run)" >&2
      exit 0
    fi
    ;;
esac

if ! command -v jq >/dev/null 2>&1; then
  echo "advance-pipeline-lock: jq not installed; cannot advance lock" >&2
  exit 0
fi

# canon DIR → the resolved physical path, or the ./- and slash-stripped string when
# the directory does not exist. Both sides of every directory comparison go through
# it: the lock records the relative path the pipeline wrote (docs/tasks/…) while an
# orchestrator often passes the resolver's absolute one (task.123 QA cycle 4, CR-4).
canon() {
  local stripped
  stripped=$(printf '%s' "$1" | sed -E 's#^\./##; s#/+$##')
  (cd "$stripped" 2>/dev/null && pwd -P) || printf '%s' "$stripped"
}

# restore_lock DOC_DIR — the --restore mode. See the header for the contract.
# mtime_of FILE → seconds since the epoch, or 0 with a stderr warning when neither stat
# form yields a number. GNU first: on GNU coreutils `stat -f` is FILE-SYSTEM mode — it
# prints filesystem fields and exits 0 or 1 depending on the build — so the BSD form
# cannot be tried first with `||` (task.124 QA cycle 1, CR-1: the first candidate always
# won on Linux). `stat -c` is an illegal option on BSD, which fails cleanly to the BSD
# form. The digits guard is what makes a bad read a 0, never a `[ x -gt y ]` abort that
# silently keeps the first candidate.
mtime_of() {
  local m
  m=$(stat -c %Y "$1" 2>/dev/null) || m=$(stat -f %m "$1" 2>/dev/null) || m=""
  case "$m" in
    ''|*[!0-9]*)
      echo "advance-pipeline-lock: could not read the mtime of '$1' (got '${m:-nothing}') — treating as 0" >&2
      m=0 ;;
  esac
  printf '%s' "$m"
}

# choose_candidate DOC_DIR → sets CHOSEN (the newest candidate for this document) and
# MINE (every candidate for it). Exit 1 with the reason on stderr when nothing is usable.
# The ONE selection: `--restore` consumes what this chooses, `--restore --which` prints it,
# and grant-qa-cycles.sh reads its never-lower guard from it — a second derivation anywhere
# is a guard that can pass on one file while the restore consumes another (task.130).
# Raised ONLY by the --accept-legacy flag — never seeded from the environment, so a stray
# exported ACCEPT_LEGACY cannot make every restore accept legacy snapshots (task.130 CR-6).
ACCEPT_LEGACY=0
# Raised ONLY by --allow-dod-gaps, for the same reason: never seeded from the environment.
ALLOW_DOD_GAPS=0
CHOSEN=""; MINE=()

# is_dod_gaps_halt SNAPSHOT DOC_DIR → 0 when SNAPSHOT records a /finalise DoD-gaps halt: its
# halt_step is 7 (a string when the HALT snippet wrote it through `jq --arg`, so compared as text)
# and the work item's newest DoD reads `**Final Status:** ❌ GAPS`. Keyed on the facts the
# re-entry script keys on, never on a `halt_reason` token: no writer emits one for this halt
# (`git grep finalise-dod-gaps` finds none), so a guard on a token would never fire (task.276).
is_dod_gaps_halt() {
  local snap="$1" doc_dir="$2" step dod
  step=$(jq -r '.halt_step // empty | tostring' "$snap" 2>/dev/null)
  [ "$step" = "7" ] || return 1
  dod=$(newest_dod "$doc_dir") || return 1
  [ -n "$dod" ] && [ -f "$dod" ] && grep -q '^\*\*Final Status:\*\* ❌ GAPS' "$dod"
}
choose_candidate() {
  local doc_dir="$1" want candidates=() c c_dir m legacy_paths=()
  [ -d "$doc_dir" ] || { echo "advance-pipeline-lock: --restore needs an existing <doc-dir>, got '$doc_dir'" >&2; exit 1; }
  want=$(canon "$doc_dir")
  [ -f "$SNAPSHOT" ] && candidates+=("$SNAPSHOT")
  # `find`, not a glob: this file is run under zsh as well as bash (the test suite's
  # interpreter pass), and zsh's nomatch aborts the whole function on an unmatched
  # pattern — the same defect task.124 Phase 2 removes from the HALT snippets.
  while IFS= read -r c; do
    [ -n "$c" ] && candidates+=("$c")
  done < <(find "$(dirname "$LOCK")" -maxdepth 1 -name "$(basename "$LOCK").pausing.*" -type f 2>/dev/null)
  if [ ${#candidates[@]} -eq 0 ]; then
    echo "advance-pipeline-lock: no lock at '$LOCK', no halt snapshot at '$SNAPSHOT' and no orphaned claim at '$LOCK.pausing.*' — nothing to restore" >&2
    exit 1
  fi
  # Provenance ranks above mtime (task.130 QA cycle 3, CR-6): a candidate MATCHED by its
  # directory always outranks one accepted only by --accept-legacy (matched by absence), so a
  # newer legacy file cannot win over — and then consume as a loser — a verified same-document
  # claim. Within a rank the newest wins (the detector's rule, task.120 bug.5).
  local matched_newest=-1 legacy_newest=-1 legacy_chosen=""
  for c in "${candidates[@]}"; do
    jq -e 'type == "object"' "$c" >/dev/null 2>&1 || { echo "advance-pipeline-lock: '$c' is not a JSON object — skipped" >&2; continue; }
    # Refuse a directory holding a control character BEFORE the shell reads it (bug.17). The
    # `$(jq -r …)` below is not a faithful copy of the JSON string: zsh keeps an embedded NUL and
    # canon()'s `cd` truncates at it, and both shells strip a trailing newline — so `<doc>\u0000x`
    # and `<doc>\n` each read back as `<doc>` and passed the compare for a string the candidate
    # does not hold. The test runs in jq, on the JSON value, where no shell has touched it.
    if jq -e '(.task_or_story_directory // "") | type == "string" and (explode | any(. < 32 or . == 127))' "$c" >/dev/null 2>&1; then
      echo "advance-pipeline-lock: '$c' has a task_or_story_directory containing a control character — refusing to restore from it" >&2
      continue
    fi
    c_dir=$(jq -r '.task_or_story_directory // ""' "$c")
    if [ -z "$c_dir" ] && [ "$ACCEPT_LEGACY" != "1" ]; then
      # A snapshot with no directory predates task.123 and can belong to ANY document; a match
      # by absence is a guess. Refuse it by name so the operator decides (task.130). The
      # recovery advice is NOT printed here: a matched candidate later in the loop may still
      # restore, and advice for a restore that then succeeds is noise (task.130 5c CR-2). It
      # prints once, below, only when nothing is chosen.
      echo "advance-pipeline-lock: legacy-snapshot: '$c' carries no task_or_story_directory — skipped" >&2
      legacy_paths+=("$c")
      continue
    fi
    if [ -n "$c_dir" ] && [ "$(canon "$c_dir")" != "$want" ]; then
      echo "advance-pipeline-lock: '$c' is for '$c_dir', not '$doc_dir' — refusing to restore from it" >&2
      continue
    fi
    MINE+=("$c")
    m=$(mtime_of "$c")
    if [ -n "$c_dir" ]; then
      if [ "$m" -gt "$matched_newest" ]; then CHOSEN="$c"; matched_newest="$m"; fi
    else
      if [ "$m" -gt "$legacy_newest" ]; then legacy_chosen="$c"; legacy_newest="$m"; fi
    fi
  done
  # A legacy candidate is chosen only when no directory-matched candidate exists.
  [ -n "$CHOSEN" ] || CHOSEN="$legacy_chosen"
  if [ -z "$CHOSEN" ]; then
    if [ ${#legacy_paths[@]} -gt 0 ]; then
      echo "advance-pipeline-lock: no candidate for '$doc_dir' — the only one(s) found are legacy snapshots (see above); pass --accept-legacy to restore one for '$doc_dir', or delete it (Step 8 removes a sole legacy snapshot)" >&2
    else
      echo "advance-pipeline-lock: no halt snapshot or orphaned claim is for '$doc_dir' — nothing restored" >&2
    fi
    exit 1
  fi
}

restore_lock() {
  local doc_dir="$1" chosen step tmp lock_dir
  if [ -f "$LOCK" ]; then
    # A lock the PreCompact hook marked paused is the resume record itself: clear the mark
    # in place (a fresh session's Resume and an in-session --restore both land here). The
    # document check is --restore's own rule — a paused lock for another document is that
    # run's, and clearing it would re-arm the Stop hook on a run nobody resumed.
    if jq -e 'type == "object" and (.paused | type) == "object"' "$LOCK" >/dev/null 2>&1; then
      [ -d "$doc_dir" ] || { echo "advance-pipeline-lock: --restore needs an existing <doc-dir>, got '$doc_dir'" >&2; exit 1; }
      lock_dir=$(jq -r '.task_or_story_directory // ""' "$LOCK")
      if [ -n "$lock_dir" ] && [ "$(canon "$lock_dir")" != "$(canon "$doc_dir")" ]; then
        echo "advance-pipeline-lock: the lock at '$LOCK' is paused for '$lock_dir', not '$doc_dir' — nothing cleared" >&2
        exit 1
      fi
      clear_pause || exit 1
      echo "advance-pipeline-lock: lock present and paused — pause cleared in place at step $(jq -r '.current_step // "?"' "$LOCK")"
      exit 0
    fi
    echo "advance-pipeline-lock: lock present at '$LOCK' — nothing to restore"
    exit 0
  fi
  choose_candidate "$doc_dir"
  chosen="$CHOSEN"
  # A /finalise DoD-gaps halt is entered through reenter-qa-after-finalise.sh, which decides between
  # re-entering the QA loop (a CODE fix) and step 7 (a document-only fix). A plain --restore here
  # consumed the snapshot that script reads and left a step-7 lock over a head no gate had read
  # (task.203, obs #46). Refused BEFORE any write, so the snapshot is untouched; --allow-dod-gaps is
  # the one bypass, passed by that script and named as the document-only route to step 7.
  if [ "$ALLOW_DOD_GAPS" != 1 ] && is_dod_gaps_halt "$chosen" "$doc_dir"; then
    echo "advance-pipeline-lock: '$chosen' is a /finalise DoD-gaps halt (halt_step 7, the newest DoD reads ❌ GAPS) — nothing restored, snapshot kept. If the gaps were closed by a CODE change, run reenter-qa-after-finalise.sh '$doc_dir' (it restores for itself and re-enters the QA loop). If the fix is document-only, resume at step 7 with: advance-pipeline-lock.sh --restore --allow-dod-gaps '$doc_dir'" >&2
    exit 1
  fi
  mkdir -p "$(dirname "$LOCK")"
  tmp=$(mktemp "$(dirname "$LOCK")/.advance-pipeline-lock.XXXXXX") || {
    echo "advance-pipeline-lock: could not create temp file beside '$LOCK'" >&2
    exit 1
  }
  # current_step = halt_step when the snapshot carries one (a HALT records the step it
  # halted IN, which is the step still to run), else the candidate's own current_step.
  # `tonumber?`: a HALT snippet that wrote halt_step through `--arg` stored a string, and
  # every reader of current_step compares it numerically.
  # `waiting_on` is dropped too: a rebuilt lock is not waiting on anything THIS session
  # dispatched, and a `--clear` issued in the no-lock window was a no-op — a wait carried
  # over from the snapshot would keep the Stop hook allowing every stop, a real stall
  # included, until its recorded budget elapsed (task.124 QA cycle 2, CR-3).
  # `task_or_story_directory` is stamped when the candidate carries none — the --accept-legacy
  # case. The flag is the operator asserting which document a pre-task.123 snapshot belongs
  # to; a rebuild that dropped that assertion produced a lock whose NEXT pause or HALT
  # snapshotted legacy-shaped again — refused by the next --restore, unmatched by the
  # detector, and eligible for Step 8's sole-legacy delete from another document's run — so
  # the recovery the flag exists for never stuck (task.130 Step 5c review, CR-1). A candidate
  # that already names a directory keeps its own; `//` never overwrites a present value.
  if ! jq --arg dir "$doc_dir" \
          '(.current_step = ((.halt_step // .current_step) | (tonumber? // .)))
           | .task_or_story_directory = ((.task_or_story_directory // "") | if . == "" then $dir else . end)
           | del(.halted_at, .halt_reason, .halt_step, .paused_at, .pause_reason, .paused, .waiting_on, .skill_loads)' "$chosen" > "$tmp"; then
    rm -f "$tmp"
    echo "advance-pipeline-lock: could not rebuild the lock from '$chosen'" >&2
    exit 1
  fi
  mv "$tmp" "$LOCK"
  # Consume EVERY candidate for this document, not only the winner: a losing same-document
  # snapshot left behind is the stale-snapshot-after-merge leftover this mode exists to end
  # (task.124 QA cycle 1, CR-8). Candidates for other documents were never in `MINE`.
  local losers=() c
  for c in "${MINE[@]}"; do
    [ "$c" = "$chosen" ] && continue
    rm -f "$c" && losers+=("$c")
  done
  rm -f "$chosen"
  step=$(jq -r '.current_step // "?"' "$LOCK")
  if [ ${#losers[@]} -gt 0 ]; then
    echo "advance-pipeline-lock: lock restored from $chosen at step $step (also removed ${#losers[@]} older candidate(s) for this document: ${losers[*]})"
  else
    echo "advance-pipeline-lock: lock restored from $chosen at step $step"
  fi
  exit 0
}

# Fail closed on an empty or whitespace-only lock, at every site that reads or
# writes the lock JSON.
#
# `jq` given empty input emits NOTHING and exits 0. Both consequences are silent:
# the read below falls back to 0, and the `if ! jq` write guard does not fire, so
# `mv` installs a zero-byte file and the caller is told "step 0 -> 5" for an
# advance that did not happen — in the pipeline's own state machine. A
# whitespace-only lock is worse: it TRUNCATES a file that had content.
#
# Every other malformed input (null, absent, "abc", -3, 3.7, 1e400, malformed
# JSON, non-JSON) already fails closed here. This was the one hole.
#
# Tested textually rather than with a second `jq` call: it tests exactly the
# stated condition and does not depend on jq's empty-input exit code, which is 4
# for `-e .` but 0 for a filter — the very inconsistency that caused the bug.
#
# NOT called from `--complete`, which removes the lock without parsing it.
# Gating that would make a corrupt lock permanently unclearable, which is a worse
# failure than the one being fixed. Pinned by a test so a later widening of this
# guard fails rather than ships.
require_parsable_lock() {
  # ONE decision predicate. `jq -e 'type == "object"'` rejects every shape that
  # cannot carry pipeline state:
  #   • empty            — jq exits 4 on empty input
  #   • whitespace-only  — same
  #   • malformed JSON   — parse error
  #   • parses, but is not an object (`null`, `[]`, `"str"`, `42`) — the case
  #     that matters most, because `jq` accepts these and `.current_step = $n`
  #     on any of them FABRICATES `{"current_step":5}` from a file that never
  #     held an object. Reported as a real advance. That is the defect this
  #     whole task exists to close, wearing a different shape.
  #
  # An earlier revision tested emptiness separately, as its own `exit 1` ahead
  # of this. Mutation proof retired it: with this predicate in place, deleting
  # that branch left all 30 tests green — it was control flow no test could
  # falsify. It survives below only to CHOOSE THE MESSAGE, never to decide.
  #
  # Not called from `--complete`, which removes the lock without parsing it.
  # Gating that would make a corrupt lock permanently unclearable — worse than
  # the bug being fixed. Pinned by scenario 11 so a later widening breaks.
  if ! jq -e 'type == "object"' "$LOCK" >/dev/null 2>&1; then
    if [ ! -s "$LOCK" ] || [ -z "$(tr -d '[:space:]' < "$LOCK")" ]; then
      echo "advance-pipeline-lock: lock file '$LOCK' is empty or whitespace-only; refusing to advance" >&2
    else
      echo "advance-pipeline-lock: lock file '$LOCK' is not a JSON object; refusing to advance" >&2
    fi
    exit 1
  fi
}

# clear_pause — drop the PreCompact hook's `paused` mark from a present, parsable lock and
# consume that pause's snapshot (header: The `paused` mark). Silent and exit 0 when there is
# no mark. The snapshot is consumed only when it is a PreCompact one (`pause_reason:
# "precompact"`) for the lock's own document: a terminal HALT's snapshot, or one for another
# document, is not this pause's record. The notice goes to stderr, so a caller that reads
# stdout (a numeric advance's `step X → Y`) sees what it always saw.
clear_pause() {
  local tmp at step lock_dir snap_dir consumed=""
  jq -e '(.paused | type) == "object"' "$LOCK" >/dev/null 2>&1 || return 0
  at=$(jq -r '.paused.at // "?"' "$LOCK" 2>/dev/null)
  step=$(jq -r '.paused.step // "?"' "$LOCK" 2>/dev/null)
  tmp=$(mktemp "$(dirname "$LOCK")/.advance-pipeline-lock.XXXXXX") || {
    echo "advance-pipeline-lock: could not create temp file beside '$LOCK' — paused mark NOT cleared" >&2
    return 1
  }
  # The pause's time outlives the mark: skill-resolution.js `loaded` reads it, and a load
  # recorded before it was made in the session the compaction ended (task 323). A mark with no
  # `at` is a pause at an unknown time: stamp the moment it is cleared, which no earlier load can
  # pass, rather than null, which every load would (task 323 QA cycle 1, T323-QA-3).
  if ! jq '.last_pause_at = (.paused.at // (now | floor | todate)) | del(.paused)' "$LOCK" > "$tmp"; then
    rm -f "$tmp"
    echo "advance-pipeline-lock: jq write failed — paused mark NOT cleared" >&2
    return 1
  fi
  mv "$tmp" "$LOCK"
  if [ -f "$SNAPSHOT" ] && jq -e 'type == "object" and .pause_reason == "precompact"' "$SNAPSHOT" >/dev/null 2>&1; then
    lock_dir=$(jq -r '.task_or_story_directory // ""' "$LOCK")
    snap_dir=$(jq -r '.task_or_story_directory // ""' "$SNAPSHOT")
    if [ -n "$lock_dir" ] && [ "$(canon "$snap_dir")" = "$(canon "$lock_dir")" ]; then
      rm -f "$SNAPSHOT" && consumed="; its snapshot $SNAPSHOT consumed"
    fi
  fi
  echo "advance-pipeline-lock: paused mark cleared (paused at step $step, $at)$consumed — the Stop hook guards this run again" >&2
  return 0
}

# halt_lock DOC_DIR REASON STEP — the --halt mode: a terminal HALT in one call (task.276, obs #49).
# The HALT used to be a copied `jq`/`rm` fence in three SKILL.md files and the QA-loop escalation
# block, and a HALT that ran only the message left the lock in place with no snapshot — three runs
# (task.205, task.238, task.242), each recovered by a snapshot written by hand. One writer, so the
# state a HALT leaves is a property of this code and not of whichever fence a session followed.
# Order: the snapshot is written first (mktemp + mv, atomic) and the lock removed only after it
# exists, so a failure between the two leaves a lock and a snapshot, never neither. STEP defaults to
# the lock's own current_step; it is stored as a string, as the old fence's `jq --arg` did, and
# --restore reads it back with tonumber.
halt_lock() {
  local doc_dir="$1" reason="$2" step="$3" tmp lock_dir snap_dir ts
  [ -d "$doc_dir" ] || { echo "advance-pipeline-lock: --halt needs an existing <doc-dir>, got '$doc_dir'" >&2; exit 1; }
  if [ ! -f "$LOCK" ]; then
    # Idempotent: a second call finds the first call's result — no lock, a snapshot for this document.
    if [ -f "$SNAPSHOT" ] && jq -e 'type == "object" and (.halt_reason | type) == "string"' "$SNAPSHOT" >/dev/null 2>&1; then
      snap_dir=$(jq -r '.task_or_story_directory // ""' "$SNAPSHOT")
      if [ -z "$snap_dir" ] || [ "$(canon "$snap_dir")" = "$(canon "$doc_dir")" ]; then
        echo "advance-pipeline-lock: already halted — no lock, snapshot $SNAPSHOT present (halt_step $(jq -r '.halt_step // "?"' "$SNAPSHOT"))"
        exit 0
      fi
      echo "advance-pipeline-lock: no lock at '$LOCK', and the halt snapshot is for '$snap_dir', not '$doc_dir' — nothing halted" >&2
      exit 1
    fi
    echo "advance-pipeline-lock: no lock at '$LOCK' and no halt snapshot for '$doc_dir' — nothing to halt" >&2
    exit 1
  fi
  require_parsable_lock
  lock_dir=$(jq -r '.task_or_story_directory // ""' "$LOCK")
  if [ -n "$lock_dir" ] && [ "$(canon "$lock_dir")" != "$(canon "$doc_dir")" ]; then
    echo "advance-pipeline-lock: the lock at '$LOCK' is for '$lock_dir', not '$doc_dir' — nothing halted" >&2
    exit 1
  fi
  [ -n "$step" ] || step=$(jq -r '.current_step // "?"' "$LOCK")
  ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  tmp=$(mktemp "$(dirname "$LOCK")/.advance-pipeline-lock.XXXXXX") || {
    echo "advance-pipeline-lock: could not create temp file beside '$LOCK' — nothing halted" >&2
    exit 1
  }
  if ! jq --arg reason "$reason" --arg step "$step" --arg ts "$ts" \
          '. + {halted_at: $ts, halt_reason: $reason, halt_step: $step}' "$LOCK" > "$tmp"; then
    rm -f "$tmp"
    echo "advance-pipeline-lock: jq write failed — nothing halted, lock kept" >&2
    exit 1
  fi
  mv "$tmp" "$SNAPSHOT"
  rm -f "$LOCK"
  # `find -delete`, not a glob in the rm: an unmatched glob aborts the whole command under zsh
  # (the rule in docs/reference/anti-patterns.md).
  find "$(dirname "$LOCK")" -maxdepth 1 -name 'test-output-*.log' -delete 2>/dev/null || true
  # The post-condition the HALT checklist asserts, checked here so no caller has to: lock absent,
  # snapshot present and carrying the reason.
  if [ -e "$LOCK" ] || ! jq -e '.halt_reason' "$SNAPSHOT" >/dev/null 2>&1; then
    echo "advance-pipeline-lock: halt post-condition failed (lock present, or snapshot unreadable at '$SNAPSHOT')" >&2
    exit 1
  fi
  echo "advance-pipeline-lock: halted at step $step — snapshot $SNAPSHOT written, lock removed"
  exit 0
}

NEXT=""
DOD_ARG=""
DOD_FLAG=""
case "$1" in
  --halt)
    shift
    HALT_REASON=""; HALT_STEP=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --reason) [ $# -ge 2 ] || usage; HALT_REASON="$2"; shift 2 ;;
        --step) [ $# -ge 2 ] || usage; HALT_STEP="$2"; shift 2 ;;
        --*) echo "advance-pipeline-lock: unknown --halt flag '$1'" >&2; usage ;;
        *) break ;;
      esac
    done
    [ -n "$HALT_REASON" ] || { echo "advance-pipeline-lock: --halt needs --reason <text>" >&2; usage; }
    [ $# -eq 1 ] || { echo "advance-pipeline-lock: --halt takes its flags BEFORE the <doc-dir>, and exactly one <doc-dir>; got: $*" >&2; usage; }
    case "$HALT_STEP" in ''|[1-8]) ;; *) echo "advance-pipeline-lock: --step must be 1..8, got '$HALT_STEP'" >&2; exit 1 ;; esac
    halt_lock "$1" "$HALT_REASON" "$HALT_STEP"
    ;;
  # --complete and `--skill commit-changes` are handled above the jq gate.
  --restore)
    shift
    WHICH=0
    while [ $# -gt 0 ]; do
      case "$1" in
        --which) WHICH=1; shift ;;
        --accept-legacy) ACCEPT_LEGACY=1; shift ;;
        --allow-dod-gaps) ALLOW_DOD_GAPS=1; shift ;;
        --*) echo "advance-pipeline-lock: unknown --restore flag '$1'" >&2; usage ;;
        *) break ;;
      esac
    done
    # Exactly ONE positional may remain. A trailing flag (`--restore <dir> --which`) used to
    # fall through this check and run a full, consuming restore where a read-only query was
    # asked for (task.130 QA cycle 1, bug 1). Anything after the directory is a usage error.
    [ $# -eq 1 ] || { echo "advance-pipeline-lock: --restore takes flags BEFORE the <doc-dir>, and exactly one <doc-dir>; got: $*" >&2; usage; }
    if [ "$WHICH" -eq 1 ]; then
      # Print the candidate --restore would consume. No writes, nothing consumed. stdout is
      # a path or empty — the lock-present notice goes to stderr so a caller reading stdout
      # as a path never receives prose (task.130 QA cycle 1, CR-4).
      if [ -f "$LOCK" ]; then
        echo "advance-pipeline-lock: lock present at '$LOCK' — nothing to restore" >&2
        exit 0
      fi
      choose_candidate "$1"
      printf '%s\n' "$CHOSEN"
      exit 0
    fi
    restore_lock "$1"
    ;;
  --clear-pause)
    [ $# -eq 1 ] || usage
    require_parsable_lock
    clear_pause || exit 1
    exit 0
    ;;
  --skill)
    [ $# -ge 2 ] || usage
    SKILL_NAME="$2"
    # finalise only: the DoD whose **Final Status:** decides the advance (task 222).
    [ "${3:-}" = "--dod" ] && { DOD_FLAG=1; DOD_ARG="${4:-}"; }
    case "$SKILL_NAME" in
      create-branch)              NEXT=2 ;;
      review-story|review-task)   NEXT=3 ;;
      develop)                    NEXT=4 ;;
      create-pr)                  NEXT=5 ;;
      # review-pr is Step 5c, the QA loop's exit gate. It is listed explicitly
      # rather than left to the `*)` catch-all below: both arms exit 0, so this
      # is a documentation and testability change, not a behavioural one.
      # The loop's sub-skills advance nothing, but one returning IS this session carrying on,
      # so a paused mark goes (header: The `paused` mark). A non-object lock is left alone and
      # still exits 0: this arm never failed on a corrupt lock.
      qa-story|qa-task|qa-fix|review-pr)
        jq -e 'type == "object"' "$LOCK" >/dev/null 2>&1 && clear_pause
        exit 0 ;;  # iterative loop, orchestrator manages
      finalise)                   NEXT=8 ;;
      *)
        # Unknown skill = not a pipeline sub-skill = silent noop
        exit 0
        ;;
    esac
    ;;
  --help|-h)
    usage
    ;;
  *)
    NEXT="$1"
    ;;
esac

# Validate NEXT is an integer 1..8
case "$NEXT" in
  1|2|3|4|5|6|7|8) ;;
  *)
    echo "advance-pipeline-lock: invalid next step '$NEXT' (expected 1..8)" >&2
    exit 1
    ;;
esac

require_parsable_lock
# Before the idempotency and finalise-hold exits, not after: the Stop hook's re-assert is a
# no-op advance, and it must still clear a pause (header: The `paused` mark).
clear_pause
CURRENT=$(jq -r '.current_step // 0' "$LOCK" 2>/dev/null)
if [ -z "$CURRENT" ] || [ "$CURRENT" = "null" ]; then
  CURRENT=0
fi

# Idempotent: already at or past the target step
if [ "$NEXT" -le "$CURRENT" ] 2>/dev/null; then
  exit 0
fi

# finalise reaches 8 only on an accepted DoD (task 222, obs #79). On gaps, the develop
# pipelines HALT at Step 7; a lock at 8 then made the resume read Step 7 as done. The
# guard sits after the parse, so a corrupt lock is still exit 1, and after the
# idempotency check, so a lock already at 8 stays a silent noop.
if [ "${SKILL_NAME:-}" = "finalise" ]; then
  HOLD=""
  GAPS_READ=""
  if [ -z "$DOD_FLAG" ]; then
    HOLD="no --dod given"
  elif [ -z "$DOD_ARG" ]; then
    HOLD="--dod given an empty path"
  elif [ ! -f "$DOD_ARG" ]; then
    HOLD="$DOD_ARG is not a file"
  elif ! grep -q '^\*\*Final Status:\*\* ✅ ACCEPTED' "$DOD_ARG"; then
    HOLD="$DOD_ARG does not read **Final Status:** ✅ ACCEPTED"
    GAPS_READ=1
  fi
  if [ -n "$HOLD" ]; then
    # A DoD that was read and has gaps ends that finalise run: the next one needs its own
    # load, so its record goes (task 323). The other three arms say nothing about a run.
    if [ -n "${GAPS_READ:-}" ] && jq -e '(.skill_loads | type) == "object" and (.skill_loads | has("finalise"))' "$LOCK" >/dev/null 2>&1; then
      HOLD_TMP=""
      if ! { HOLD_TMP=$(mktemp "$(dirname "$LOCK")/.advance-pipeline-lock.XXXXXX") \
               && jq 'del(.skill_loads.finalise)' "$LOCK" > "$HOLD_TMP" \
               && mv "$HOLD_TMP" "$LOCK"; }; then
        [ -n "$HOLD_TMP" ] && rm -f "$HOLD_TMP"
        echo "advance-pipeline-lock: could not drop the finalise load record — the next finalise run must still be loaded" >&2
      fi
    fi
    echo "advance-pipeline-lock: finalise not accepted ($HOLD) — lock held at step $CURRENT" >&2
    exit 0
  fi
fi

# Write through a `mktemp` file in the lock's own directory, not `$LOCK.tmp`.
# The old redirect FOLLOWED a pre-existing symlink on that predictable path,
# writing the JSON through to the target before `mv`. `mktemp` creates O_EXCL on
# an unpredictable name, so a planted symlink is never opened.
#
# `set -o noclobber` was the other candidate and is weaker: it refuses to
# overwrite an existing file, but a symlink pointing at a NON-EXISTENT target is
# still created through it, leaving the hole open.
#
# Side effect, deliberate: the lock's mode becomes 0600 (mktemp's default) rather
# than umask-derived 0644. `.claude/state/` is per-user state, so this is a
# tightening with no reader affected.
TMP=$(mktemp "$(dirname "$LOCK")/.advance-pipeline-lock.XXXXXX") || {
  echo "advance-pipeline-lock: could not create temp file beside '$LOCK'" >&2
  exit 1
}
if ! jq --argjson n "$NEXT" '.current_step = $n' "$LOCK" > "$TMP"; then
  rm -f "$TMP"
  echo "advance-pipeline-lock: jq write failed" >&2
  exit 1
fi
mv "$TMP" "$LOCK"
echo "advance-pipeline-lock: step $CURRENT → $NEXT"
exit 0

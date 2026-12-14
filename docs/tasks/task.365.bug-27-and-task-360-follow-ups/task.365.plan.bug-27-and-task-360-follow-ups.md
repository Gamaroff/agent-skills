---
id: task.365.plan
title: "Implementation Plan: Close the follow-ups from bug 27 and task 360"
type: plan
task-ref: task.365.bug-27-and-task-360-follow-ups.md
---

# Implementation Plan: Close the follow-ups from bug 27 and task 360

> Requirements and success criteria: [task.365.bug-27-and-task-360-follow-ups.md](task.365.bug-27-and-task-360-follow-ups.md)

## Overview

Write each failing test first, make the smallest change that turns it green, then correct the wording (Phase 1 has no failing-first step: its check already exists, so its test is a characterization test, proven by mutation). Line numbers were re-read on 2026-12-14; find each place by its quoted text.

## Phase-by-Phase Implementation Guide

### Phase 1: Hold the stop on a failed exclude list at the runner

**Files to modify:**
- `tests/test-remote-runner.test.js`: a new test beside "the exclude list drops a root-level ignored directory…"

**No change to `run.sh` or `scripts/lib/sync-worktree.sh`.** Task 363 (PR #1061) put the check there: `sync_worktree_to_remote` returns 1 with `✗ could not list the gitignored files, so nothing was sent` when `unsent_path_patterns` fails, and `run.sh` ends on it with `|| exit 1`. Do not add a second check to `run.sh`.

**Test:** use `makeRepo` and `makeStubs`. Add a `git` stub to the stub directory that exits 128 when its arguments hold `ls-files` and runs the real git (by absolute path) otherwise. Assert:
- status 1, and stderr holds `could not list the gitignored files`
- no line in the call log starts with `rsync`
- the log holds a `bash -s -- release` call after the `take` call

**Prove it holds.** The test is green on arrival, so do both mutations and put each back: remove the `|| { … return 1; }` after `unsent_path_patterns` in `sync-worktree.sh`, and remove the `|| exit 1` after `sync_worktree_to_remote` in `run.sh`. Each must turn the test red for the reason the assertions name (an `rsync` call in the log, or a status other than 1). A stub that fails the run earlier would also be red-free under the mutation, so run the existing control test with the same stub directory and confirm it stays green.

### Phase 2: Bind `DOC_FILE` in `/finalise`

**Files to modify:**
- `skills/finalise/SKILL.md`: the `PRIOR_DOD=` block in Step 2, and the `status-history.js` block in Step 7.3
- `evals/shared/tests/finalise-bug-mode.test.mjs`

**The count block:**

```bash
DOC_FILE="{the document path argument}"
case "$DOC_FILE" in *'{'* | '') echo "HALT: DOC_FILE must be bound in this block"; exit 1 ;; esac
[ -r "$DOC_FILE" ] || { echo "HALT: cannot read $DOC_FILE"; exit 1; }
# How many acceptance blocks does the body already contain? `grep -c` prints 0 and exits 1 when there are none.
PRIOR_DOD=$(grep -cE '^## Definition of Done.*(PASSED|✅)' "$DOC_FILE" || true)
echo "PRIOR_DOD=$PRIOR_DOD"
```

The `echo` is needed: the next step reads the number, and a variable does not outlive its block.

**The Status History block:** bind `DOC_FILE="{the bug report path}"` and refuse a placeholder or an empty value before the engine call. Follow the block at `:3495`, which does this for the gaps path. Its `--status` and `--notes` values are placeholders too; refuse those in the same `case`.

**The population test:** read `skills/finalise/SKILL.md`, take every fenced `bash` or `sh` block (fences may be indented), keep those whose text matches `\$\{?DOC_FILE`, and assert that each has a line matching `^\s*DOC_FILE=`. Report the opening line number of each failing block. Assert that at least one block was found, so a change to the fences cannot make the test pass on nothing.

**The executed tests:** extract each block the way `kindBlock()` and `gapsCommentBlock()` do, and run it for each shell in `SHELLS`.

### Phase 3: Correct the wording

**Files to modify:**
- `docs/contributing/testing-remote.md`
- `scripts/remote-test/run.sh`, the `32)` arm of the `--unlock` case
- `skills/finalise/SKILL.md`, the HALT text and the paragraph that starts "**`--bug` is opt-in"
- `CHANGELOG.md`

**Suggested text:**

| Place | New text |
| --- | --- |
| `testing-remote.md`, step 4 | "`--unlock` does not remove a lock it reads as live. One gap remains: if the lock changes hands in the few commands between its last check and the removal, the new owner's lock is removed (bug 27)." |
| `run.sh`, exit 32 | "the lock was not removed: it may belong to a live run. Wait for it, then try again." |
| `testing-remote.md`, both `--prune-images` passages | add "or when a lock cannot be read" |
| `finalise/SKILL.md`, HALT | "(a story or task run writes statuses a bug report must not carry)" |
| `finalise/SKILL.md`, paragraph | say what such a run does: it writes `status: accepted`, commits and pushes it, and 7.7 refuses only when the run did not bind the parent's stem |

Check that task 360's entry is still under `[Unreleased]` before editing it. A released entry stays as it is.

## Key Patterns and References

- `cleanup()` in `run.sh` runs on every exit, releases the lock and deletes the exclude file (`SYNC_EXCLUDES`, set by `sync-worktree.sh`). Add no second trap.
- `skills/finalise/SKILL.md` is a source file. Run `npm run bundle:check` after editing it anyway.
- The HALT's words `is a bug report — re-run as /finalise --bug <path>` are asserted in two places in `finalise-bug-mode.test.mjs`. Keep them.

## Testing Approach

Run the two test files locally and the full suite with `npm run test:remote`. Do each mutation listed in the task's section 8 by hand, confirm the red, and put the change back.

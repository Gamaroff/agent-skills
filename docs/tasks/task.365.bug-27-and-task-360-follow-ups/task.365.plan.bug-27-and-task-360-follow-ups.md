---
id: task.365.plan
title: "Implementation Plan: Close the follow-ups from bug 27 and task 360"
type: plan
task-ref: task.365.bug-27-and-task-360-follow-ups.md
---

# Implementation Plan: Close the follow-ups from bug 27 and task 360

> Requirements and success criteria: [task.365.bug-27-and-task-360-follow-ups.md](task.365.bug-27-and-task-360-follow-ups.md)

## Overview

Write each failing test first, make the smallest change that turns it green, then correct the wording. Line numbers are from `694b58ab9`; find each place by its quoted text.

## Phase-by-Phase Implementation Guide

### Phase 1: Stop on a failed exclude list

**Files to modify:**
- `scripts/remote-test/run.sh`: the `ls-files` pipeline after `EXCLUDES=$(mktemp)`
- `tests/test-remote-runner.test.js`: a new test beside "the exclude list drops a root-level ignored directory…"

**Exact changes:**

```bash
# An empty list is a valid answer; a failed command is not. Without this check the sync runs with no
# excludes and copies every ignored file to the shared server (task 365).
git -C "$REPO_ROOT" ls-files -z --others --ignored --exclude-standard --directory | tr '\0' '\n' | sed 's#^#/#' >"$EXCLUDES" || {
  echo "✗ could not list the ignored files, so the sync's exclude list is not known: nothing was synced" >&2
  exit 1
}
```

`pipefail` is already set at the top of the script, so the pipeline carries git's status. Do not test for an empty file: a clean checkout has no ignored files.

**Test:** use `makeRepo` and `makeStubs`. Add a `git` stub to the stub directory that exits 128 when its arguments hold `ls-files` and runs the real git (by absolute path) otherwise. Assert:
- status 1, and stderr names the exclude list
- no line in the call log starts with `rsync`
- the log holds a `bash -s -- release` call after the `take` call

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

- `cleanup()` in `run.sh` runs on every exit, releases the lock and deletes the exclude file. Add no second trap.
- `skills/finalise/SKILL.md` is a source file. Run `npm run bundle:check` after editing it anyway.
- The HALT's words `is a bug report — re-run as /finalise --bug <path>` are asserted in two places in `finalise-bug-mode.test.mjs`. Keep them.

## Testing Approach

Run the two test files locally and the full suite with `npm run test:remote`. Do each mutation listed in the task's section 8 by hand, confirm the red, and put the change back.

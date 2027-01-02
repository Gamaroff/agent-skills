# Bug Report: Task 395 - Ignoring a file that was held fails Step 8

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-11
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

`docs/reference/configuration.md` says to commit an untracked file, add it to `.gitignore`, or move it away. After
the guard has held the file once, the second choice makes the last check of Step 8 fail.

## Steps to Reproduce

1. Run the guard with an untracked `out.log`, then Restore Held Files.
2. Add `out.log` to `.gitignore`, commit and push.
3. Run Step 8's check 5 (`verify-push-state.sh`, with each held path that still exists as a `--scope`).

## Expected Behavior

The check passes: an ignored file is not unpushed work.

## Actual Behavior

Exit 2: "`--scope 'out.log'` names no path git knows". Control: when `out.log` is committed instead, the check
passes.

## Impact

The pipeline stops at its last step on a file the reader dealt with as told.

## Recommendation

Leave a held path that git now ignores out of the check.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the checklist passed every held path that exists. `verify-push-state.sh` refuses a path git does
not list, and git does not list an ignored one.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

The checklist passes a held path only when git lists a file under it, tracked or untracked. A held file that is
still uncommitted and not ignored fails the check, as before.

**Files modified**: `shared/resources/develop-pipeline-step-8-commit.md` and its bundled copies, `CHANGELOG.md`.

**Testing**: in `shared/resources/tests/step-8-completion-checklist.test.mjs`, "a new file Step 4 held and
restored, still uncommitted, fails check 5 by name" goes on to ignore the directory, then the files in it. Both
pass.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 4, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; the test that runs the shipped checklist passes in both shells. QA's script holds a copy of the old loop, so it still fails |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.5.readiness-checks-what-the-pr-will-hold.md |

# Bug Report: Task 375 - A killed gate run leaves the QA files staged for good

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-8
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

`run-with-untracked-visible.sh` restores the files from an EXIT trap. A run killed without that trap
leaves them staged, and a second run does not return them, because it lists only untracked and
intent-to-add files.

## Steps to Reproduce

In a repository with an untracked `item/qa.md`, run
`run-with-untracked-visible.sh item -- bash -c 'kill -9 $PPID'`, then
`run-with-untracked-visible.sh item -- true`.

## Expected Behavior

The second run leaves `item/qa.md` untracked.

## Actual Behavior

`A  item/qa.md` after both runs. Control: with `kill -TERM` the file is untracked again.

## Impact

The QA loop's step 0 then reads the staged files as a change by qa-fix. A gate that runs for many
minutes can be killed by a tool timeout or by memory pressure.

## Recommendation

Persist the staged list under the git directory and restore leftovers at the start of the next run,
and tell Step 4 to run the gate in the background with a log, as the QA loop's step 0a does.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the staged list lived in temp files and only an exit trap read it.

**Fix Description**: the names are recorded under the git directory, per process, before they are
staged. The next run returns a dead run's files: only those still staged as new, each one named. Step
4 says to run a long gate in the background with a log.

**Files Modified**: `shared/resources/run-with-untracked-visible.sh`, `skills/qa-fix/SKILL.md`, the
wrapper test and the bundled copies.

**Testing**: three new cases on bash and zsh; each goes red when its guard is removed.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 2 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.3.qa-fix-keeps-the-contract-it-was-given.md |

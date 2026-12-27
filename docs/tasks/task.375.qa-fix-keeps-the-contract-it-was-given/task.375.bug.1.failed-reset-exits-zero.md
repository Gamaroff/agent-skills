# Bug Report: Task 375 - A failed reset leaves the QA files staged and exits 0

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-1
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

`run-with-untracked-visible.sh` ignores a failed `git reset` in its exit trap. It deletes its list and
exits with the command's status.

## Steps to Reproduce

In a repository with an untracked file under `item/`, run the script with a command that creates
`.git/index.lock`.

## Expected Behavior

The script names the paths still staged and exits non-zero.

## Actual Behavior

`exit=0`, `git status` shows `A  item/qa.md`. Control with no lock: `exit=0`, `?? item/qa.md`.

## Impact

The QA loop's no-change HALT cannot fire while a QA file is left staged.

## Recommendation

In the trap, on a failed reset print the paths and exit non-zero. Add a test.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the exit trap ignored the status of `git reset`.

**Fix Description**: the trap prints the files still staged and exits 3 when the command had passed.

**Files Modified**: `shared/resources/run-with-untracked-visible.sh`

**Testing**: a reset that fails is reported, and a passing command does not exit 0 (mutation-proven).

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |

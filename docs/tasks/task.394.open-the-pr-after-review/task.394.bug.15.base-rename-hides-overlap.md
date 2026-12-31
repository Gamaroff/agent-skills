# Bug Report: Task 394 - A base rename hides an overlap from the readiness step

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-15
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

The overlap diffs in `pr-readiness.sh` leave rename detection on. When the base renames a file the branch changed, one side lists the old name and the other the new one.

## Steps to Reproduce

1. Change `foo.txt` on the branch and record `reviewed_head`.
2. Rename `foo.txt` to `bar.txt` on the base.
3. Run `pr-readiness.sh --base develop`.

## Expected Behavior

A non-empty `overlap`, so the run reviews again.

## Actual Behavior

`ready`, `overlap: []`. An edit to `foo.txt` on the base gives `overlap: ["foo.txt"]`.

## Impact

The branch's change is carried into a renamed file and opens in the PR without a second review.

## Recommendation

Add `--no-renames` to the overlap diffs and a rename case to `pr-readiness.test.mjs`.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 3 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 3 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.4.open-the-pr-after-review.md |

## Developer Fix Cycle

**Root cause**: the overlap diffs paired a delete with an add, so a renamed file's old name appeared on one side only.

**Fix**: every overlap diff runs with `--no-renames`, both for this run's merge and for the comparison with the reviewed commit.

**Files**: `shared/resources/pr-readiness.sh`. **Tests**: `pr-readiness.test.mjs` ("a file the base renamed still counts as overlap", both paths).

# Bug Report: Task 394 - The late resume table can open the PR without a passing readiness step

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-8
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

In `develop-pipeline-resume-contract.md`, § "`openPr: late` — what proves Steps 4 to 6", the rows "loop passed, readiness not `ready`" and "pushed, no PR" can both hold, and no precedence is stated.

## Steps to Reproduce

1. A late run clears review, then readiness answers `tests-failed` and halts. The halt pushes the branch.
2. Resume. The verdict is terminal, `origin/<branch>` is at `HEAD`, there is no PR, and the readiness record is not `ready`.

## Expected Behavior

Exactly one row matches, and it sends the run to the readiness step.

## Actual Behavior

Both rows' evidence holds; "pushed, no PR" says to open the PR.

## Impact

A resume can open the PR with failing tests. The readiness record also carries no commit, so one left by an earlier run reads as `ready`.

## Recommendation

"Pushed, no PR" needs a readiness record that reads `ready` for the current `HEAD`; otherwise go to the readiness step.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 2 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 2 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.3.open-the-pr-after-review.md |

## Developer Fix Cycle 2

The "pushed, no PR" row is gone. One row, "loop passed, no PR", sends the run back to the readiness step, pushed or not, whatever an earlier record says. Running readiness again is safe.

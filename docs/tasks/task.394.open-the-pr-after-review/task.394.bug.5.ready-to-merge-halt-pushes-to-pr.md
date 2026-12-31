# Bug Report: Task 394 - The "ready to merge" halt pushes to the open PR

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

The `halt-ready-to-merge` row commits the implementation report and runs the terminal HALT block. With a PR open, `push-held.sh --site halt` pushes that commit.

## Steps to Reproduce

Lock with `open_pr: late` and a `pr_url`, one report commit held; run `push-held.sh --site halt`.

## Expected Behavior

No commit reaches the PR for the close, so CI runs once.

## Actual Behavior

`halt: pushed`.

## Impact

A second CI run starts while the user is told the PR is ready once CI is green.

## Recommendation

Hold the push on this halt, and carry the report on the documentation branch.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

The close block sets `push_hold` on the lock for `halt-ready-to-merge`; `push-held.sh --site halt` then keeps everything local. The halt commits nothing, and the report goes on the documentation branch. Test: `open-pr-late-wiring.test.mjs` runs the close block and the HALT block and counts pushes (red with the hold removed).

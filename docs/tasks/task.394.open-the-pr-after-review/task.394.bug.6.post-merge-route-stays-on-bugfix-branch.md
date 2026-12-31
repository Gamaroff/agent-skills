# Bug Report: Task 394 - The post-merge close stays on the merged bugfix branch

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`finalise` creates the documentation branch only when the checkout is `develop`, `main` or `master`. The `finalise-post-merge` row does not switch off the bugfix branch first.

## Steps to Reproduce

Run finalise's branch `case` on `bugfix/b`, then on `develop` as the control.

## Expected Behavior

The closing record is committed on `docs/{bug-prefix}-dod`.

## Actual Behavior

On `bugfix/b` it commits to `bugfix/b`. On `develop` it creates `docs/bug.1-dod`.

## Impact

The closing record lands on a merged branch and never reaches the base.

## Recommendation

Have the row check out the updated base before `/finalise --bug`.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

The `finalise-post-merge` route now moves onto the updated base before `/finalise --bug`, setting the uncommitted report aside and putting it back. A plain checkout refused a real run (tracked report, unpushed record commit, stale local base); the test reproduces that case. Test: `open-pr-late-wiring.test.mjs` (red with the move removed).

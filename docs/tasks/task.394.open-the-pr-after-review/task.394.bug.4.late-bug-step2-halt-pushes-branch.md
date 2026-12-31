# Bug Report: Task 394 - A Step 2 halt of a late bug run pushes the branch

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`develop-bug` says a branch halted at Step 2 (duplicate, stale or needs detail) stays local. `open_pr` is on the lock from Step 1, so `push-held.sh --site halt` creates the remote branch.

## Steps to Reproduce

Lock with `open_pr: late` and no `pr_url`, branch never pushed; run `push-held.sh --site halt`.

## Expected Behavior

For a bug halted before there is work, nothing is pushed.

## Actual Behavior

`halt: pushed`; the remote branch now exists.

## Impact

A stray remote branch for a bug nothing was done for.

## Recommendation

Push a late HALT only once there is work to keep (for `develop-bug`, after Step 2b).

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

`push-held.sh --site halt` keeps a `develop-bug` branch local until Step 2b has run (`tracker_step` on the lock). Success criterion 4 has a sentence for this exception, approved by Lorien Gamaroff. Test: `push-policy.test.mjs` (red with the fix removed).

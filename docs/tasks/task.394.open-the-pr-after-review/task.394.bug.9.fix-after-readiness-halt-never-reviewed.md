# Bug Report: Task 394 - A fix made after a readiness HALT reaches the PR unreviewed

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-9
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

"After the Loop" step 1 keeps an existing `reviewed_head` (`//=`), and `pr-readiness.sh` looks only at merges since it. An ordinary commit made after the review is never noticed.

## Steps to Reproduce

1. Run the record block on a lock with no `reviewed_head`.
2. Commit a code file.
3. Run the block again, then `pr-readiness.sh --base develop`.

## Expected Behavior

The unreviewed commit sends the run back to review.

## Actual Behavior

`reviewed_head` is unchanged and readiness answers `ready`, exit 0.

## Impact

After a `tests-failed` halt, the fix for that failure opens in the PR without any review. The same block is in `develop-bug-step-5-6-verify-loop.md`.

## Recommendation

When code commits that are not merges or pipeline records follow `reviewed_head`, clear it and return to 5a.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 2 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 2 |
| 2026-12-31 | Reopened | qa-task | Not fixed for merges, see bug 14; task.394.qa.3.open-the-pr-after-review.md |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 3 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.4.open-the-pr-after-review.md |

## Developer Fix Cycle 2

`pr-readiness.sh` answers `unreviewed-commits` when work was committed after `reviewed_head`, and both loops go back to 5a. The work item's own records pass, as does the content the pipeline commits for you (`reviewed_blobs`: carried doc fixes and `prepareCommand` output). Tests: `pr-readiness.test.mjs` and `open-pr-late-wiring.test.mjs`.

## Developer Fix Cycle 3

The mechanism was replaced (design decision by Lorien Gamaroff). No `reviewed_head` is stored: `pr-readiness.sh` reads the reviewed commit from the newest passing gate's `head:` (a bug run: the bug report's `**Verified head**`) and compares HEAD with that commit merged with the base. See bug 14.

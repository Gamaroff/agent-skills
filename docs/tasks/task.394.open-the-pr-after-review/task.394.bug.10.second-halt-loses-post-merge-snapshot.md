# Bug Report: Task 394 - A second halt of the post-merge close loses its snapshot

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-10
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

The stale-snapshot exception is keyed on `halt_reason == ready-to-merge`. `--restore` drops that reason, so a later halt of the same close writes a snapshot that is treated as stale.

## Steps to Reproduce

Run the Consume Output delete block on a snapshot with a merged `pr_url` and `halt_reason: dod-gaps`, for a `develop-bug` run whose bug is still open.

## Expected Behavior

The snapshot is kept until the bug is closed.

## Actual Behavior

It is removed. The control with `ready-to-merge` is kept.

## Impact

A post-merge close that halts once cannot be resumed; the next run starts from the beginning on merged work.

## Recommendation

Key the exception on state that survives a restore and a re-halt, in the delete block and the detector prompt.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 2 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 2 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.3.open-the-pr-after-review.md |

## Developer Fix Cycle 2

The exception is keyed on `skill: develop-bug`, `open_pr: late` and a halt at step 7 or later, which outlive a restore and a second halt. Delete block and detector prompt both. Test: `stale-snapshot-delete.test.mjs` cases W and W2.

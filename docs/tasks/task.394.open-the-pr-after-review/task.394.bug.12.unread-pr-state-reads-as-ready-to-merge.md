# Bug Report: Task 394 - A closed or unreadable PR reads as "ready to merge"

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-12
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

The close block in `develop-bug-step-7-close-bug.md` treats any state but `MERGED` as `halt-ready-to-merge`.

## Steps to Reproduce

Run the block with `open_pr: late` and a `pr_url`, with `gh` answering `CLOSED`, then failing.

## Expected Behavior

A closed PR and an unread state each halt with their own message.

## Actual Behavior

Both print `BUG_CLOSE=halt-ready-to-merge`, the same as `OPEN`.

## Impact

The user is told a closed PR is ready to merge. An unread state, such as Bitbucket under this `gh` call, can never reach the close.

## Recommendation

Halt as ready-to-merge only on `OPEN`; halt with a distinct reason for `CLOSED` and for no answer. Read the state through the platform-neutral PR reader.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 2 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 2 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.3.open-the-pr-after-review.md |

## Developer Fix Cycle 2

The close halts as ready-to-merge only on `OPEN`; `CLOSED` halts as `pr-closed` and no answer as `pr-unread`, all pushing nothing. Both reads go through `pr-read.sh`. Test: `open-pr-late-wiring.test.mjs`, the bug-close case.

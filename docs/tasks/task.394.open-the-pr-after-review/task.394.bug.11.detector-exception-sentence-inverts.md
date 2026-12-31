# Bug Report: Task 394 - The detector prompt's exception reads as dropping the snapshot it keeps

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-11
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

In `pipeline-resume-detector-prompt.md` item 2, the `ready-to-merge` exception was inserted between the `MERGED` condition and its "If so".

## Steps to Reproduce

Read item 2 in order: "... returns `MERGED`. Except a snapshot whose `halt_reason` is `ready-to-merge` ... so keep it as a candidate. If so, the snapshot outlived its run ... drop it from the candidates."

## Expected Behavior

"Drop it" refers to a snapshot without the exception.

## Actual Behavior

"If so" follows the exception and reads as applying to it.

## Impact

The detector can report the snapshot the sentence before says to keep, and the bug is never closed.

## Recommendation

State the condition once: merged, and the reason is not one that keeps it. Then the instruction.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 2 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 2 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.3.open-the-pr-after-review.md |

## Developer Fix Cycle 2

Item 2 states all three conditions in one sentence, says what to do with a run that still owes its close, then gives the instruction for "all three conditions hold".

# Bug Report: Task 394 - A resume during the extra review cycle opens the PR

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-13
**Severity**: HIGH
**Priority**: P1
**Status**: New
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

"After the Loop" step 3 deletes `reviewed_head` and returns to 5a. Until that cycle writes its entry, the last `### QA Cycle` entry still holds the old terminal verdict. The resume contract reads that as "loop passed, no PR" and goes to step 1, which records the current HEAD as reviewed.

## Steps to Reproduce

1. Pass the loop under `openPr: late`, then add work so readiness answers `unreviewed-commits`.
2. Run step 3, then stop the run before the next gate.
3. Resume.

## Expected Behavior

The run resumes at 5a.

## Actual Behavior

The resume table routes to step 1, and readiness then answers `ready`.

## Impact

Work that no review saw opens in the PR.

## Recommendation

Mark the review out of date where the resume reads it, in the same step that deletes `reviewed_head`. Apply it to the bug loop too.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 3 |

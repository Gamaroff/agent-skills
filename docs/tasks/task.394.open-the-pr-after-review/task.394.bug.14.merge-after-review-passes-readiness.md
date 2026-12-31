# Bug Report: Task 394 - A merge made after the review passes readiness

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-14
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`unreviewed()` in `pr-readiness.sh` walks `--no-merges`, and `since_review()` reports only files the branch had also changed. A merge of another branch, or content added inside a merge commit, is seen by neither.

## Steps to Reproduce

1. Record `reviewed_head`.
2. Merge a branch that adds `evil.js`, or add `evil.js` while committing a base merge.
3. Run `pr-readiness.sh --base develop`.

## Expected Behavior

`unreviewed-commits`.

## Actual Behavior

`ready`, with `merged: true` and an empty `overlap`. A plain commit of the same file gives `unreviewed-commits`.

## Impact

Code that no review saw opens in the PR.

## Recommendation

Report `unreviewed-commits` for a merge since the review whose second parent is not in the base, or whose tree differs from the automatic merge of its parents.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 3 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 3 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.4.open-the-pr-after-review.md |

## Developer Fix Cycle

**Root cause**: unreviewed work was found by walking commits, and merge commits were skipped.

**Fix**: one tree comparison. HEAD must equal the reviewed commit merged with the base it holds (`git merge-tree --write-tree`), apart from the work item's records and the content the pipeline commits itself. A file git's merge reports as conflicted always counts.

**Files**: `shared/resources/pr-readiness.sh`. **Tests**: `pr-readiness.test.mjs` (side-branch merge, edit inside a base merge, hand-resolved conflicts, a deleted file kept).

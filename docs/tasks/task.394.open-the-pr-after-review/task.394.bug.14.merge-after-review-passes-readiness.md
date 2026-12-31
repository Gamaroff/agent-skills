# Bug Report: Task 394 - A merge made after the review passes readiness

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-14
**Severity**: HIGH
**Priority**: P1
**Status**: New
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

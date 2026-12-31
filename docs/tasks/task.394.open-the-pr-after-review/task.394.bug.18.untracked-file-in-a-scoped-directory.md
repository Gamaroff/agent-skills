# Bug Report: Task 394 - An untracked file in a scoped directory reaches the PR unreviewed

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-18
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

The dirty-tree check reads `--untracked-files=no`. The later `/create-pr` call passes the same `--scope` directories as Step 4, and its commit step adds new files inside them.

## Steps to Reproduce

1. `openPr: late` with a passing gate on HEAD.
2. Add `src/new.txt`, untracked, where the branch already changed `src/`.
3. Run `pr-readiness.sh --base develop`, then stage with the `src` scope.

## Expected Behavior

The file stops the PR, or is left out of it.

## Actual Behavior

`ready`, and the scoped add stages `src/new.txt`.

Control: the same file committed gives `unreviewed-commits`.

## Impact

A file left by a tool or by the operator is pushed with no review.

## Recommendation

Make the post-loop `/create-pr` call commit nothing, or report untracked files that its scopes would pick up.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 4 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 4: `/create-pr` gets the work-item directory only |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.5.open-the-pr-after-review.md |

## Developer Fix Cycle

The Step 4 `/create-pr` invocations now pass `--scope {work-item-dir}` alone, so an untracked code file stays uncommitted. `pr-readiness.sh` is unchanged here. Held by a test that stages the invocations' scopes; adding a code directory back turns it red.

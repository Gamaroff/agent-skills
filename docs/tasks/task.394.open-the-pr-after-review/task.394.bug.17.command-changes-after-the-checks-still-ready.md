# Bug Report: Task 394 - A test or prepare command that changes the branch still gives ready

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-17
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`pr-readiness.sh` compares the branch with the reviewed commit before it runs the commands. Nothing looks at HEAD or the tree after `affectedTestCommand`, or at HEAD after `prepareCommand`.

## Steps to Reproduce

1. `openPr: late` with a passing gate on HEAD.
2. Set `affectedTestCommand` to one that rewrites a tracked file or commits, or `prepareCommand` to one that commits.
3. Run `pr-readiness.sh --base develop`.

## Expected Behavior

An answer other than `ready`.

## Actual Behavior

`ready` in all three cases. The rewrite is then committed by `/create-pr`, or the commit is pushed, and no review judged it.

Control: a command that writes nothing answers `ready` and leaves the tree clean.

## Impact

A snapshot update or a `--fix` lint script puts unreviewed content in the PR.

## Recommendation

Record HEAD and the porcelain status before the commands and compare after; answer a non-ready reason when either moved.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 4 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 4: new reason `command-changed-branch` |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.5.open-the-pr-after-review.md |

## Developer Fix Cycle

`pr-readiness.sh` records HEAD before the commands. After them it answers `command-changed-branch` when HEAD moved or a tracked file is modified. An untracked file a test writes does not count. Held by a test with four cases in `pr-readiness.test.mjs`; removing the check, or only its HEAD half, turns it red.

---
type: bug
status: new
severity: medium
priority: P2
task: task.345
updated: 2026-12-03
---

# Bug Report: Task 345 - A context-shifted pre-rebase copy reads `+` and is described as someone else's

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Bug ID**: TASK-345-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer (qa-task cycle 5 refute pass, CR-1, reproduced)
**Date Found**: 2026-12-03

## Description

A patch-id hashes the diff's context lines. When the base changes a line within a branch commit's
context, a clean, conflict-free rebase gives the branch commit a different patch-id. Both copies then
read `+`. The HALT's list of causes for an origin `+` line is closed: "an outside push, a merge, or a
commit the base already took". So the owner is told the copy is someone else's. Its closing rule,
"only when origin holds nothing but local's own commits, unchanged", also keeps the owner from the
force-push that is correct in this case.

## Steps to Reproduce

1. `f.txt` = `seq 1 20` on `develop`; `feat` changes line 10 to `TEN`; push.
2. `develop` changes line 8 to `EIGHT`; push.
3. Locally: `git rebase origin/develop` (no conflict), no push.
4. Run the two listings.

## Expected Behavior

The HALT allows that a `+` line may be a pre-rebase copy whose context moved.

## Actual Behavior

The listings print `ORIGIN: + f77af3d work` and `LOCAL: + a594cb5 work`.

## Impact

This fails toward review, never toward a force-push. In the crash-after-rebase case the owner is
misled and stuck. Nothing is lost.

## Recommendation

Make the `+` cause list non-exhaustive and name this case. Say that a range-diff `!` pair which
differs only in context lines is still local's own commit.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-03 | New | qa-task | Found by task.345.qa.5.develop-next-divergence-halt-listing.md |

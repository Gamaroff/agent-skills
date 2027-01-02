# Bug Report: Task 395 - A failed git status is read as a clean tree

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

`status()` in `pr-readiness.sh` ends in `|| true`. A `git status` that fails gives the same empty list as a
clean tree.

## Steps to Reproduce

1. Commit a submodule, then make its `.git` file point nowhere. `git status` now exits 128.
2. Change a tracked file and do not commit it.
3. Run `pr-readiness.sh --base develop`.

## Expected Behavior

A reason other than `ready`, with a detail that says `git status` failed.

## Actual Behavior

`ready`. Control: with the submodule intact the answer is `dirty-tree`. `develop` behaves the same.

## Impact

An uncommitted change is not reported, so the checks ran on content the PR does not hold.

## Recommendation

Keep the exit code of `git status` and end the run when it is not zero.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: `|| true` was there for the `grep` that finds nothing, and it hid the exit code of git too.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

`status()` returns git's failure, and each of its four callers ends the run with `dirty-tree`, no `paths` and a
`detail`. The three `git diff` listings beside them were unchecked in the same way and now stop the run too.

**Files modified**: `shared/resources/pr-readiness.sh` and its three bundled copies; the `dirty-tree` row in
`shared/resources/develop-pipeline-step-4-create-pr.md`.

**Testing**: "a git listing that fails is never read as an empty one" in
`shared/resources/tests/pr-readiness.test.mjs` fails each call in turn, and a control run after it is `ready`.

## Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 2, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.3.readiness-checks-what-the-pr-will-hold.md |

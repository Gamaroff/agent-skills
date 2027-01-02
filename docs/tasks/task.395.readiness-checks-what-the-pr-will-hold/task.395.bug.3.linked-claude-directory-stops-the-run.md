# Bug Report: Task 395 - A linked .claude directory stops the run

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

The untracked check in `pr-readiness.sh` leaves out `.claude/*` and not `.claude`. The Pre-flight Guard
leaves out both.

## Steps to Reproduce

1. Make `.claude` a symlink to a directory, and ignore `.claude/`. The slash does not match a link.
2. Configure `pipeline.affectedTestCommand`.
3. Run `pr-readiness.sh --base develop`.

## Expected Behavior

`ready`: the pipeline's own state is never the project's work.

## Actual Behavior

`untracked-files`, naming `.claude`. The guard does not hold it, so the second run gives the same answer and
the run halts. Control: a real `.claude` directory gives `ready`. `develop` gives `ready` for both.

## Impact

A repository that shares `.claude` by a link cannot open a PR through the pipeline.

## Recommendation

Leave out `.claude` as well, as the guard does.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: git lists a link without a trailing slash, and the check matched `.claude/*` only.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

The check leaves out `.claude` too, and no other name that starts with it.

**Files modified**: `shared/resources/pr-readiness.sh` and its three bundled copies.

**Testing**: "a linked .claude does not stop the run" in `shared/resources/tests/pr-readiness.test.mjs`. It also
asserts that `.claude-notes` still stops the run.

## Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 2, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.3.readiness-checks-what-the-pr-will-hold.md |

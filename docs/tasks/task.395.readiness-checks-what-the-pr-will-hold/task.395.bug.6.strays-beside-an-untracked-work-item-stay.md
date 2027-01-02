# Bug Report: Task 395 - Stray files beside an untracked work item stay in the tree

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Where nothing under `docs/` is tracked, git lists the whole directory as one untracked entry, `docs/`. That
entry holds the work item, so the guard leaves it, and with it every other file below it.

## Steps to Reproduce

1. In a repository with no tracked file under `docs/`, add `docs/t/plan.md` (the work item), `docs/stray.md`
   and `docs/t2/other.js`.
2. Run the Pre-flight Guard for `docs/t`, in bash or zsh.

## Expected Behavior

`docs/stray.md` and `docs/t2/` are held, and `docs/t/` stays.

## Actual Behavior

The guard exits 0 and prints nothing. Both strays stay in the tree. Control: with one tracked file under
`docs/`, both are held. `develop` did worse: it held `docs/` whole, the work item included.

## Impact

With a command configured, the readiness step then names the strays as `untracked-files`. The guard cannot
hold them, so the second answer is a HALT. This is the first work item of a new project.

## Recommendation

When an untracked directory holds a scope path, list what is in it and hold the entries outside the scope.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the guard took git's entries as they came. `docs/` contains a scope path, so it has to stay, and
the guard never asked what else was in it.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

When an untracked directory contains a path that stays, the guard lists every file in it and holds what is
outside. A directory there with nothing to keep is held whole, as git would name it had the work item been
tracked.

**Files modified**: `shared/resources/step4-hold.js`, `CHANGELOG.md`, and the bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, "what stands beside an untracked work item is
held, and the work item stays".

## Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 3, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.4.readiness-checks-what-the-pr-will-hold.md |

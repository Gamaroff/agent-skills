# Bug Report: Task 395 - A second hold writes through a held link

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-8
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

The guard checks that a name is free in the hold directory, but not that the directories above it are real
ones. A held link to a directory is followed.

## Steps to Reproduce

1. Make `foo` an untracked link to a directory outside the repository, and run the guard. It holds `foo`.
2. Make `foo` a real directory with a tracked file, and add an untracked `foo/x.txt`.
3. Run the guard again, then Restore Held Files.

## Expected Behavior

The second guard run stops and names `foo/x.txt`, and nothing moves.

## Actual Behavior

The second run exits 0 and says it holds `foo/x.txt`. The file is in the directory the link points at, outside
the hold directory. Restore stops on `foo` and never names `foo/x.txt`. Control: when the held `foo` is a real
directory, both files come back.

## Impact

A file leaves the repository for a place no record names.

## Recommendation

Before a move, check each parent inside the hold directory, and stop when one is not a real directory.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the check for a name already held looked at the whole path only. It did not see that a parent of
the path was itself a held link.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

The check walks the path from the top. A held file or link under the name of a parent stops the guard before
anything moves, and the `HALT:` line names it.

**Files modified**: `shared/resources/step4-hold.js` and its bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, "the guard stops at a held name that is back
as a directory, and moves nothing" has two cases with a held link, one and two levels down.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 4, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.5.readiness-checks-what-the-pr-will-hold.md |

# Bug Report: Task 395 - Restore cannot finish after a partial hold

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

When the hold directory is on another filesystem, `mv` copies and then deletes. It cannot delete from a
read-only directory, so it fails with a full copy made and the source still complete. The guard halts and
says to run Restore Held Files. Restore cannot remove its copy from the read-only directory either.

## Steps to Reproduce

1. Use a checkout on another filesystem than `/tmp`.
2. Add an untracked directory `gomod/pkg` with mode 555 that holds a file with mode 444.
3. Run the Pre-flight Guard, then Restore Held Files twice, in bash or zsh.

## Expected Behavior

The guard halts. Restore finishes, because the tree lacks nothing.

## Actual Behavior

Restore halts on every run with "what the tree lacks is still in" the hold directory. The hold record stays,
so Step 8 refuses to finish. Control: a writable directory is held and restored. On `develop` both failures
were ignored and the run went on.

## Impact

The run stops, and the way out that it names does not work. No file is lost.

## Recommendation

Remove the partial copy when the move fails and the source is complete, or make the held directories
writable before removing what the tree already has.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: a move to another filesystem is a copy and then a delete, and it can stop between the two.
Cleaning up after it would be one more rule in shell that had drawn a finding at two gates.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

Both blocks are now one-line calls to `step4-hold.js`. It holds files in the repository's git directory, on the
same filesystem as the tree, so a move is one rename: it happens or it does not. In the reported case the guard
now holds `gomod/` whole, and Restore brings it back with its modes. A directory that cannot be renamed stops
the guard and stays where it is, and Restore then finishes.

**Files modified**: `shared/resources/step4-hold.js` (new), `shared/resources/develop-pipeline-step-4-create-pr.md`,
a comment in `shared/resources/advance-pipeline-lock.sh`, and the bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, "a directory that cannot be moved stays
whole, and Restore finishes", "a read-only directory inside a held one comes back with its mode, over a partial
copy too", "Restore names what it cannot put back, and the next run finishes", and two linked-worktree cases, one
on another filesystem.

## Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 2, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.3.readiness-checks-what-the-pr-will-hold.md |

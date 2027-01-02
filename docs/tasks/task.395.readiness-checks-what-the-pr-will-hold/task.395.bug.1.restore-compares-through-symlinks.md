# Bug Report: Task 395 - Restore Held Files compares through symlinks

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-01

## Description

Restore Held Files asks `cmp` whether a held file and the file now in the tree are the same. `cmp`
follows symlinks, so it compares what the links point at, not the links.

## Steps to Reproduce

1. Hold a symlink `n` that points at a file holding `one`.
2. Put a regular file `n` holding `one` in the tree.
3. Run the Restore Held Files block, in bash or zsh.

The other direction: hold a relative symlink `rel`, put the same symlink back in the tree, run the block.

## Expected Behavior

A link and a regular file are different versions: the block stops and keeps both. Two links with the
same target are the same version: the block finishes.

## Actual Behavior

The first case prints `Restored held files` and the tree's regular file is now the link. The second case
stops with "the tree has another version of these", because the held copy of a relative link points at
nothing in the hold directory.

Control: two regular files that differ stop the block, as they should.

## Impact

The first case replaces a file the user has in the tree, which is what this check was added to prevent.
The content is equal at that moment, so nothing is lost until one side changes. The second case stops a
run that had nothing to lose.

## Recommendation

Compare the type first. When either side is a symlink, the two are the same only if both are symlinks
with the same target. Use `cmp` for two regular files only.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the block used `cmp` as its only test of sameness, and `cmp` opens what a link points at.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

Two links are one version when their targets are equal. A link and a file are always two versions. `cmp`
compares two regular files only. The copy back uses `cp -RP`, which copies a link as a link on every
platform.

**Files modified**: `shared/resources/develop-pipeline-step-4-create-pr.md` and its three bundled copies.

**Testing**: four cases in `shared/resources/tests/step-4-leak-check.test.mjs` ("Restore takes … for one
version / two"), in bash and zsh. The two cases reported here were red before the fix. Each part of the
comparison has a mutant that turns one of them red.

## Status History

| Date | Status | Changed By | Notes |
|------|--------|------------|-------|
| 2027-01-01 | New | qa-task | Found by the diff review in QA cycle 1, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.2.readiness-checks-what-the-pr-will-hold.md |

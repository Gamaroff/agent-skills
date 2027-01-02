# Bug Report: Task 395 - Step 8 reads a lost hold directory as clear

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-9
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Cycle 3 made Restore stop when the recorded hold directory has gone and held files are missing. The pipeline's
last check asks `advance-pipeline-lock.sh --hold-state`, which has its own rule and answers `clear`.

## Steps to Reproduce

1. Run the guard with one stray file.
2. Move the hold directory away.
3. Run `advance-pipeline-lock.sh --hold-state`, then Restore Held Files.

## Expected Behavior

Both report the missing file.

## Actual Behavior

`--hold-state` prints `clear`. Restore stops and names `stray.txt`. Control: with the directory in place,
`--hold-state` prints `pending`.

## Impact

Step 8 passes, and `--complete` then deletes the two records that name the missing file.

## Recommendation

Report `pending` when the named directory has gone and a recorded path is not in the tree.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: cycle 3 taught Restore that a hold directory can be deleted with files in it. `--hold-state`
still read a missing directory as a finished Restore.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

`--hold-state` reads the list of held paths when the directory has gone. It prints `clear` only when each one is
in the tree, and `pending` with the first missing path otherwise, or when the list cannot be read.

**Files modified**: `shared/resources/advance-pipeline-lock.sh` and its bundled copies, `CHANGELOG.md`.

**Testing**: in `shared/resources/advance-pipeline-lock.test.sh`, the cases `missing`, `back` and "a gone hold
directory with no list", for `--hold-state` and `--complete`, in bash and zsh.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 4, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; QA's reproduction now gives the expected result in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.5.readiness-checks-what-the-pr-will-hold.md |

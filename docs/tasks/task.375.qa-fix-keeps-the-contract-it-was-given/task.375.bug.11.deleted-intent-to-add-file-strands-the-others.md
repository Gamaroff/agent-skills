# Bug Report: Task 375 - A deleted intent-to-add file strands the others

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-11
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (diff code review, reproduced by QA)
**Date Found**: 2026-12-28

## Description

`run-with-untracked-visible.sh` returns intent-to-add files with one `git add -N` call over all of
them. If the wrapped command deletes one of those files, that call fails for the whole list.

## Steps to Reproduce

1. In a repository, create `item/one.md` and `item/two.md` and mark both with `git add -N`.
2. Run `run-with-untracked-visible.sh item -- rm item/one.md`.

## Expected Behavior

`item/two.md` is intent-to-add again and the run exits with the command's status, 0.

## Actual Behavior

```
fatal: pathspec 'item/one.md' did not match any files
run-with-untracked-visible: could not return these files; they are still staged:
item/one.md
item/two.md
exit=3
?? item/two.md
```

`item/two.md` is left plain untracked, the message says both are still staged when neither is, and
the next run does not restore the intent-to-add mark.

Control: with a command that deletes nothing, both files stay intent-to-add and the run exits 0.

## Impact

A passing gate reports a failure with a false message, and a developer's intent-to-add mark is lost.
No file content is lost.

## Recommendation

In the restore path, leave a file that no longer exists out of the `git add -N` list, as the recovery
of a killed run already does. Add a test that deletes one of two intent-to-add files during the run.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-28

**Root Cause**: the live restore and the recovery of a killed run each decided how to return a file,
and only the recovery checked that the file still existed.

**Fix Description**: that decision is now made once, in `unstage()`, which both paths call. A file
deleted since is left unstaged; the others are marked again. `git add -N` now takes `-f`, because an
ignored file that was marked before failed the same batch.

**Files Modified**: `shared/resources/run-with-untracked-visible.sh`, its test and the bundled copy.

**Testing**: four new cases on bash and zsh (deleted file, the same after a killed run, ignored
file, run from a subdirectory). Each of six mutants of the changed lines turns one red.

## Status History

| Date       | Status | Changed By | Notes           |
| ---------- | ------ | ---------- | --------------- |
| 2026-12-28 | New    | QA         | Filed by gate 3 |
| 2026-12-28 | Ready for QA | qa-fix | Fix implemented |
| 2026-12-28 | Closed | qa-task | Verified by task.375.qa.4.qa-fix-keeps-the-contract-it-was-given.md |

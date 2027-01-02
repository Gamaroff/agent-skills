# Bug Report: Task 395 - Under openPr: late, a stopped Restore matches no row of the resume table

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-13
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Bug 10's fix writes `pr_url` to the lock before Restore Held Files. Under `openPr: late`, the resume contract
finds a run that stopped after its PR opened by an empty `pr_url`. That field is now filled when Restore stops.

## Steps to Reproduce

1. On a lock with `open_pr: late`, let the guard hold an untracked file.
2. Write another version of that file in the tree.
3. Run Record the PR on the lock, then Restore Held Files, as `develop-pipeline-step-4-create-pr.md` orders them.
4. Read the table in `develop-pipeline-resume-contract.md`, § `openPr: late`.

## Expected Behavior

One row names where the run goes on: Restore Held Files, then the steps after the PR.

## Actual Behavior

Restore exits 1 with `pr_url` filled. "PR open, `pr_url` not yet written" and "loop passed, no PR" both need it
empty, and no other row describes the run. Control: in `develop`'s order the field is still empty at that point,
and the first of those rows matches.

## Impact

A resume can take the loop for finished and go to Step 7. The Post-PR Steps, the `in-review` and
`ready-for-merge` signals and the summary comment are then skipped. Step 8 still stops on the held files. What a
resume does was read from the contract; no resume was run.

## Recommendation

Add a row for a PR that is on the lock while its later steps are not done: go on at Restore Held Files, then the
Post-PR Steps.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 5; QA reproduced the lock state |

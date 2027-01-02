# Bug Report: Task 395 - Under openPr: late, a stopped Restore matches no row of the resume table

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-13
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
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

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the table told an unfinished PR step from a finished one by an empty `pr_url`. Since bug 10 that
field is filled first. The old row also left out Restore Held Files.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

One row replaces "PR open, `pr_url` not yet written". It matches a passed review, a PR for the branch and a lock
still at step 5, whether or not `pr_url` is set. The run goes on at Restore Held Files, then the Post-PR Steps.
The resume detector's row for `openPr: late` no longer asks for an empty `pr_url`.

**Files modified**: `shared/resources/develop-pipeline-resume-contract.md`,
`shared/resources/pipeline-resume-detector-prompt.md`, `CHANGELOG.md`, and the bundled copies.

**Testing**: none. Both files are instructions, and no resume was run.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 5; QA reproduced the lock state |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | The table has a row for this state |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.6.readiness-checks-what-the-pr-will-hold.md |

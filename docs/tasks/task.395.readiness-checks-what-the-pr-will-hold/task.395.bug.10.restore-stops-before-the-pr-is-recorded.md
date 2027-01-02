# Bug Report: Task 395 - Restore can stop the run before the open PR is recorded

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-10
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Step 4 opens the PR, restores the held files, and only then writes the PR's address into the pipeline lock.
Restore stops when a held name is back in the tree with other content.

## Steps to Reproduce

1. With an untracked, un-ignored `coverage/r.txt`, run the guard. It holds `coverage/`.
2. Write a different `coverage/r.txt`, as a configured test command does.
3. Run Restore Held Files.

## Expected Behavior

The PR is recorded before anything can stop the step.

## Actual Behavior

Restore stops and names `coverage/r.txt`. The PR is open, and the lock has no `pr_url`. Control: with the same
content, Restore finishes. On `develop` the older file silently replaced the newer one.

## Impact

The run halts with an open PR that a resume does not know about.

## Recommendation

Write `pr_url` straight after `/create-pr`, before Restore Held Files.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: the lock was written in the Post-PR Steps, which follow Restore. Restore could not stop the run
before this task, so the order did not matter.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

The block that writes `pr_url` is now the end of "Invoke /create-pr", before Restore. The two documents that
open the PR after the review loop say so too.

**Files modified**: `shared/resources/develop-pipeline-step-4-create-pr.md`,
`shared/resources/develop-pipeline-step-5-6-qa-loop.md`,
`skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`, `CHANGELOG.md`, and the bundled copies.

**Testing**: in `shared/resources/tests/step-4-leak-check.test.mjs`, "a Restore that stops the run leaves the PR
on the lock" runs the blocks in the document's own order until one fails.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 4, reproduced by QA |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | Fixed; the test that runs the step's blocks in order passes in both shells |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.5.readiness-checks-what-the-pr-will-hold.md |

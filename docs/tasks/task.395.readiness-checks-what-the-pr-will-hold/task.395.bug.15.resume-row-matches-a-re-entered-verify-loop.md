# Bug Report: Task 395 - The new resume row matches a run that still owes a verify

**Task**: [Link](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Bug ID**: TASK-395-BUG-15
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2027-01-02

## Description

Bug 13's fix added the row "PR open, the steps after it not finished" to the `openPr: late` resume table. For
`develop-bug` it also matches a run whose DoD gaps were fixed by a code change, which has to verify again first.

## Steps to Reproduce

1. Take a late `develop-bug` run with its PR open and its last Verify Cycle at PASS, halted at Step 7 on DoD gaps.
2. Commit a code fix and run `reenter-verify-after-finalise.sh`.
3. Stop the run before the next `### Verify Cycle` entry, and read the resume table.

## Expected Behavior

The run goes back to the verify loop, because no verify has read the fix.

## Actual Behavior

The lock is at step 5, `pr_url` is filled and the last Verdict is PASS, so the row matches. It sends the run to the
Post-PR Steps, and from there to Step 7. Control: before the gaps halt the lock is at step 7, and the row does not
match. The row on `develop` asked for an empty `pr_url`, so it did not match either.

QA reproduced the lock with the script. What a resume then does is read from the table.

`develop-task` and `develop-story` are not affected: their "terminal 5c verdict" follows the rule of the 5–6 row,
which already leaves such a run out.

## Impact

A code fix can reach the merge with no verify.

## Recommendation

Leave such a run out of the row, by the count of `### Verify Cycle` entries that `verify_reentry` records, and
send it to the verify loop.

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2027-01-02

**Root cause**: each `develop-bug` cell said for itself when a PASS counts, and none of them knew that
`verify_reentry` makes the last PASS an old one.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2027-01-02

The section now says once what a counted PASS is, and three rows use it. With `verify_reentry` on the lock, a PASS
counts only when the report holds more `### Verify Cycle` entries than `report_entries`. So this run matches the
"mid-loop" row, which goes back to the verify loop.

**Files modified**: `shared/resources/develop-pipeline-resume-contract.md` and the bundled copies.

**Testing**: none. It is an instruction, and no resume was run.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2027-01-02 | New | qa-task | Found by the diff review in QA cycle 6; QA reproduced the state |
| 2027-01-02 | In Progress | qa-fix | Root cause found |
| 2027-01-02 | Ready for QA | qa-fix | One definition of a counted PASS; three rows use it |
| 2027-01-02 | Closed | qa-task | Verified by task.395.qa.7.readiness-checks-what-the-pr-will-hold.md |

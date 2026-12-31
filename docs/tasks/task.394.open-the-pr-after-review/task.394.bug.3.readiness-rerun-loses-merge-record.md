# Bug Report: Task 394 - A readiness re-run loses the record of the base merge

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-3
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`merged` and `overlap` describe one invocation of `pr-readiness.sh`. A run can merge the base and then end in `tests-failed`, `prepare-failed` or `prepare-changed-files`. The next run finds the base already merged.

## Steps to Reproduce

Scratch repository: the base and the branch both change `shared.txt`; `affectedTestCommand: test -f ok`. Run the script, commit `ok`, run it again.

## Expected Behavior

The second record still names the merge and `shared.txt`, so the extra review cycle runs.

## Actual Behavior

First: `tests-failed`, `merged: true`, `overlap: ["shared.txt"]`. Second: `ready`, `merged: false`, `overlap: []`.

## Impact

Under `late`, reviewed files that the merge changed are never reviewed again.

## Recommendation

Measure the overlap against the reviewed commit, or keep `merged` and `overlap` until a review has read the merge.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

After the review loop the pipeline records the reviewed commit on the lock (`reviewed_head`). `pr-readiness.sh` reads it and reports every merge made since that commit, on every run, until the lock field is cleared by the next review. A `reviewed_head` that is not in `HEAD`'s history is a usage error. Tests: `pr-readiness.test.mjs` and `open-pr-late-wiring.test.mjs` (both red with the read removed).

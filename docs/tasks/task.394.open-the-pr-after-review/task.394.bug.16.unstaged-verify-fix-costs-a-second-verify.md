# Bug Report: Task 394 - A fix applied on a passing verify is left unstaged, so the run verifies again

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-16
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

`develop-bug` applies non-blocking findings on a PASS cycle, but no step says to stage them. After the loop, `--record-carry` notes staged files only, and the commit step takes the bug directory only. The code fix stays in the working tree.

## Steps to Reproduce

1. `openPr: late`, a bug run whose verify passes with one non-blocking finding.
2. Apply the fix to a source file and write `**Verified head**`.
3. Run "After the Loop" as written: `--record-carry`, commit the bug directory, then the Readiness Step.

## Expected Behavior

The applied fix is taken as part of the passing verify, and readiness answers `ready`.

## Actual Behavior

`dirty-tree` naming the source file. Committing it, as that answer asks, then gives `unreviewed-commits`, which returns the run to another verify.

Control: the same fix staged first records and answers `ready`.

## Impact

One wasted verify cycle per occurrence, counted against the budget of 5. A verify that applies a fix again repeats it.

## Recommendation

Say where the fix is staged, in the step that applies it, and hold the documented order with a test that runs it.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 4 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 4: the carry block of "When a verify passes" stages the applied fixes |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.5.open-the-pr-after-review.md |

## Developer Fix Cycle

The block in step 1 of "When a verify passes" now runs `git add -- {applied-paths}` before `--record-carry`. An empty list is a no-op and an unfilled slot halts. Held by two tests in `evals/shared/tests/open-pr-late-wiring.test.mjs` that run the block; removing the `git add` turns them red.

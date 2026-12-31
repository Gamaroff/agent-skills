# Bug Report: Task 394 - A resume during the extra review cycle opens the PR

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-13
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

"After the Loop" step 3 deletes `reviewed_head` and returns to 5a. Until that cycle writes its entry, the last `### QA Cycle` entry still holds the old terminal verdict. The resume contract reads that as "loop passed, no PR" and goes to step 1, which records the current HEAD as reviewed.

## Steps to Reproduce

1. Pass the loop under `openPr: late`, then add work so readiness answers `unreviewed-commits`.
2. Run step 3, then stop the run before the next gate.
3. Resume.

## Expected Behavior

The run resumes at 5a.

## Actual Behavior

The resume table routes to step 1, and readiness then answers `ready`.

## Impact

Work that no review saw opens in the PR.

## Recommendation

Mark the review out of date where the resume reads it, in the same step that deletes `reviewed_head`. Apply it to the bug loop too.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 3 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in cycle 3 |
| 2026-12-31 | Closed | qa-task | Verified by task.394.qa.4.open-the-pr-after-review.md |

## Developer Fix Cycle

**Root cause**: the reviewed commit was kept on the lock and deleted to force another review, so an interrupted run had nothing left to read and recorded the current HEAD.

**Fix**: nothing is stored or deleted. `pr-readiness.sh` reads the commit from the newest passing gate on every run, so a resume gets the same answer as the run it replaces. A newer gate that reads FAIL, or no gate, is `no-passing-review`.

**Files**: `shared/resources/pr-readiness.sh`, the Step 5–6 loop doc, the bug verify loop doc. **Tests**: `pr-readiness.test.mjs` ("a re-run after a failed test still names the merge", run three times).

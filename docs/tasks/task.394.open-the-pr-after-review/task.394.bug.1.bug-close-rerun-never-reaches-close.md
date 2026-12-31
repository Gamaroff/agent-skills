# Bug Report: Task 394 - The re-run after the merge never reaches the bug close

**Task**: [Link](./task.394.open-the-pr-after-review.md)
**Bug ID**: TASK-394-BUG-1
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-31

## Description

Under `openPr: late`, an attended `/develop-bug` run halts at "ready to merge" and tells the user to run it again after the merge. The terminal HALT removes the lock and leaves `pr_url` in the halt snapshot. The resume detector reports a snapshot whose PR is `MERGED` as `stale-snapshot: PR merged`, and the orchestrator deletes it.

## Steps to Reproduce

Read `pipeline-resume-detector-prompt.md` rule 2 beside `develop-bug-step-7-close-bug.md` § "Before Part A". The fresh run has no lock with `pr_url`, so the block answers `halt-ready-to-merge` or `early`, never `finalise-post-merge`.

## Expected Behavior

The re-run resumes at Step 7 and commits the closing record on a documentation branch (Success Criteria, Functional, fifth).

## Actual Behavior

The snapshot is deleted and the run starts over. The wiring test sets `pr_url` on a lock by hand, so it does not cover the halt, merge and re-run sequence.

## Impact

The bug stays open, or a second branch and review are started for a merged fix.

## Recommendation

Do not treat an `open_pr: late` develop-bug snapshot halted at Step 7 with an unclosed bug as stale. Test halt, merge, re-run.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-31 | New | qa-task | Found in QA cycle 1 |
| 2026-12-31 | Ready for QA | qa-fix | Fixed in QA fix cycle 1 |
| 2026-12-31 | Closed | qa-task | Verified in QA cycle 2 on 72ffcb60a: the four suites pass (134/134) and the reviewer re-probed the fix |

## Developer Fix Cycle 1

A snapshot with `halt_reason: ready-to-merge` is no longer stale: the resume detector keeps it as a candidate, and the delete block in the resume contract keeps it even when its PR reads `MERGED`. Test: `stale-snapshot-delete.test.mjs` case W (red with the exception removed).

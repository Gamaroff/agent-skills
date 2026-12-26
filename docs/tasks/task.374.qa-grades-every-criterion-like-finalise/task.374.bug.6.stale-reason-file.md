# Bug Report: Task 374 - Finalise Step 3c can read an earlier item's internal reason

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

Step 3c writes the reason to `.claude/state/internal-reason.txt` and runs the check. Nothing removes
the file.

## Steps to Reproduce

Run the Step 3c block once with a good reason, then run it again without writing the file.

## Expected Behavior

The second run exits 2.

## Actual Behavior

It reads the first reason and exits 0.

## Impact

If the write is skipped or fails, a work item passes on another item's reason.

## Recommendation

Remove the file in the block once it has been checked, and test the second run.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-26

**Root Cause**: The block read a fixed file path and left the file in place.

**Fix Description**: The block removes the file once checked and keeps the check's exit status. The file name carries the work item's id and DoD number.

**Files Modified**: `skills/finalise/SKILL.md`

**Testing**: finalise Step 3c's block refuses a prose-led internal_reason and passes a path#export one (now also runs it a second time with no write: exit 2)

## Status History

| Date | Status | By | Note |
| --- | --- | --- | --- |
| 2026-12-26 | New | qa-task | Gate 4 CR-2 |
| 2026-12-26 | Ready for QA | qa-fix | Iteration 1 |
| 2026-12-26 | Closed | qa-task | Verified by gate 5 |

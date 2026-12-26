# Bug Report: Task 374 - Success criterion 6 was reworded after review with no approver

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-4
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

The develop step added "with an active waiver" to the sixth success criterion (the verdict-agreement
check). `criteria-drift.js` reports it `reworded`, `approved: false`, against the reviewed blob.

## Steps to Reproduce

`criteria-drift.js --doc <task file> --base-from-review develop`.

## Expected Behavior

The criteria finalise reads are the reviewed ones, or an owner approves the change.

## Actual Behavior

The criterion differs from the reviewed text.

## Impact

Finalise fails an unapproved criterion edit.

## Recommendation

Restore the reviewed wording. A `WAIVED` gate is only valid with `waiver.active: true` (the gate
schema's rule), so the implementation meets the reviewed text for every valid gate. Note that reading
in the Implementation Summary.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-26

**Root Cause**: The develop step edited the criterion to describe the code.

**Fix Description**: The reviewed wording is restored. The Implementation Summary records that a `WAIVED` gate counts only with an active waiver.

**Files Modified**: `task.374.qa-grades-every-criterion-like-finalise.md`

**Testing**: none: `criteria-drift.js` checks it

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-26 | New          | QA         | Filed by gate 1 |
| 2026-12-26 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-26 | Closed       | QA         | Verified by gate 2 |

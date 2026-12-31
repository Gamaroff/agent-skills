# Bug Report: Task 381 - An interrupted design resume loses the owner's answer

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

After a keep or replace answer the resume writes a `Running qa-fix` row. If that run is interrupted, the next resume follows the ordinary row, which never passes the logged answer to `/qa-fix`.

## Steps to Reproduce

Read **Re-entry after an owner-decision or design-decision halt** and the 5b **Invoke qa-fix** step.

## Expected Behavior

Every 5b entry for that gate passes the logged answer as `Approved option:`.

## Actual Behavior

Only the first one does. The logged line also stops a second halt.

## Impact

qa-fix may patch the mechanism the owner said to replace.

## Developer Fix Cycle

### Iteration 1

**Root cause**: the answer was passed only by the step that follows the halt.
**Fix**: stated once in the QA loop's **Invoke qa-fix**; every 5b entry reads the logged line.
**Files**: the QA loop step doc, the resume contract, the wiring test.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Found in QA cycle 2 |
| 2026-12-30 | Ready for QA | qa-fix | Fixed |
| 2026-12-30 | Closed | qa-task | Verified in QA cycle 3 |

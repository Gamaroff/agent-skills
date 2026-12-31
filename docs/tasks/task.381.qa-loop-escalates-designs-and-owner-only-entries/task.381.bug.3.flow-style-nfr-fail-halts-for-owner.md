# Bug Report: Task 381 - A flow-style NFR FAIL reads as owner-only

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-3
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

`classifyOwnerOnly` asks `readNfrStatuses` for failing NFRs, which reads only block-style `status:` lines.

## Steps to Reproduce

Classify a gate whose only open entry is `suggested_owner: po` and whose NFR reads `security: {status: FAIL}`.

## Expected Behavior

`nfr-not-pass`, as for the same gate in block style.

## Actual Behavior

`owner-only`.

## Impact

The loop halts for the owner while a failing NFR waits for the developer. Committed gates in this style exist (task.207).

## Developer Fix Cycle

### Iteration 1

**Root cause**: the reader matched only a `status:` line of its own.
**Fix**: flow maps are read too; an entry with no readable status is not a PASS.
**Files**: `shared/resources/qa-diminishing-returns.js` and its test.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Found in QA cycle 2 |
| 2026-12-30 | Ready for QA | qa-fix | Fixed |
| 2026-12-30 | Closed | qa-task | Verified in QA cycle 3 |

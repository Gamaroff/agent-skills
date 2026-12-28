# Bug Report: Task 387 - criterion 5 has no timing at the reviewed head

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

Success criterion 5 bounds the median of five runs of the docs-only check. The last five runs were
taken at `d58531aed`. Code changed after it (`e8b2b9d97`), so those figures are not evidence for the
head under review.

## Expected Behavior

Five timed runs at the head the gate judges, with the load beside each, recorded in the QA report.

## Actual Behavior

No run is recorded at this head.

## Impact

Finalise would grade the criterion as failed.

## Recommendation

Take the five runs after the cycle 4 fixes, and record them in the cycle 5 QA report.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-28 | New | qa-task | Found in QA cycle 4 |

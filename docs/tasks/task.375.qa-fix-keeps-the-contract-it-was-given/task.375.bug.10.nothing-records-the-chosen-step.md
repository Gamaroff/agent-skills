# Bug Report: Task 375 - The sentence about recording the chosen step assumes a prompt that does not exist

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-10
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

The QA loop doc says "When the user picks the step, record its text verbatim in the Decisions Log".
No prompt offers the escalation entry's recommended steps: the Phase 0b options are manual fix,
accept the residual, update requirements and more cycles.

## Steps to Reproduce

Search the loop doc, the resume contract and develop-task for a prompt that offers a recommended
step.

## Expected Behavior

The text says where the choice is made: in the user's reply to the halt, or with the resume request.

## Actual Behavior

The text does not say, so an agent looks for a pick that no prompt asks for.

## Impact

The `Approved option:` pass-through can be missed.

## Recommendation

One sentence: the user names a recommended step in their own words, in reply to the halt or with the
resume request; record that step's text then. Changing the escalation prompt is out of this task's
scope.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the sentence assumed a prompt that offers the recommended steps.

**Fix Description**: it now says the user names a step in reply to the halt or with the resume
request.

**Files Modified**: `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, the contract test and
the bundled copies.

**Testing**: the contract test asserts where the choice is made.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 2 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.3.qa-fix-keeps-the-contract-it-was-given.md |

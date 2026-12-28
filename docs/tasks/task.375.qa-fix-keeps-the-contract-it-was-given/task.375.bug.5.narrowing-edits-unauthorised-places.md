# Bug Report: Task 375 - The narrowing rule orders edits Step 5 forbids

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-5
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

Step 2a says to update every hit of the old promise in the work item and CHANGELOG. Step 5 allows
only the Expected outcome and § Scope for a narrowing. A hit can sit in the title, Motivation or an
append-only Change Log row.

## Steps to Reproduce

Apply the rule to task.324's cycle-7 document: the later fix also had to add text to § 3.

## Expected Behavior

The rule says which hits are edited and which are only reported, and Step 5's list agrees.

## Actual Behavior

"Update every hit" has no exception.

## Impact

An agent either breaks Step 5 or leaves the old promise standing without saying so.

## Recommendation

Name the editable places, report the rest, and match Step 5.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the narrowing rule said "every hit" without reading Step 5's list.

**Fix Description**: it names the places it may edit and reports the others as not edited.

**Files Modified**: `skills/qa-fix/SKILL.md`

**Testing**: the rules agree with each other and say what really happens.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |

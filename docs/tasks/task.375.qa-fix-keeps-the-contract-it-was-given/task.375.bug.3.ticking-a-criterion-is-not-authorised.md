# Bug Report: Task 375 - Step 5 both orders and forbids editing a criterion's section

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-3
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

`skills/qa-fix/SKILL.md` Step 5 says Success and Acceptance Criteria are outside the authorised
sections. The new paragraph below it, and Step 5a, have qa-fix tick a criterion and add a line under
it.

## Steps to Reproduce

Read Step 5's authorised list and the two paragraphs after it.

## Expected Behavior

Ticking a criterion and adding an indented evidence line are authorised, and nothing else in the
section is.

## Actual Behavior

Neither is in the authorised list.

## Impact

An agent either skips the evidence or edits a section it was told not to.

## Recommendation

Add one entry to the authorised list for the checkbox and the indented line.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the authorised list was not updated with the new evidence rule.

**Fix Description**: the list authorises the tick and the indented evidence line, never the text.

**Files Modified**: `skills/qa-fix/SKILL.md`

**Testing**: the rules agree with each other and say what really happens.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |

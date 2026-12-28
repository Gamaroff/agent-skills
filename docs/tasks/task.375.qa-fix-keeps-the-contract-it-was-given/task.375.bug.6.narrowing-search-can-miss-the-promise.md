# Bug Report: Task 375 - The narrowing search can miss the old promise

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-6
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

Step 2a says to pick "the old promise's key phrase" and run `git grep -F`. It gives no way to pick
one, and a line-wrapped phrase returns nothing.

## Steps to Reproduce

On task.324's cycle-7 document, search `opens a way to merge`.

## Expected Behavior

The Expected outcome line is listed.

## Actual Behavior

No hits, because the phrase wraps. `merge untested code` does find it.

## Impact

The line a reviewer reads first can keep the old promise.

## Recommendation

Say to search short fragments that cannot wrap, more than one of them, and to read the Expected
outcome whether or not the search hits it.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the rule assumed one phrase, on one line.

**Fix Description**: two or three short fragments, and the Expected outcome is always read.

**Files Modified**: `skills/qa-fix/SKILL.md`

**Testing**: the rules agree with each other and say what really happens.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |

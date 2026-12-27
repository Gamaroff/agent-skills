# Bug Report: Task 375 - A criterion conflict below HIGH is not escalated as described

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-4
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

Step 2b says the pipeline's convergence check escalates an open criterion conflict to a person. That
check counts HIGH findings only.

## Steps to Reproduce

Compare Step 2b with the QA loop's convergence check.

## Expected Behavior

The text states what happens to a MEDIUM or LOW conflict, and a person sees it.

## Actual Behavior

A non-HIGH conflict can be queued again each cycle until the loop exits or hits its limit.

## Impact

The decision the rule leaves to a person may never reach one.

## Recommendation

Say what really happens, or give an open conflict its own route to a person.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the text assumed the convergence check reads every finding.

**Fix Description**: the text now says a MEDIUM or LOW conflict does not escalate on its own.

**Files Modified**: `skills/qa-fix/SKILL.md`

**Testing**: the rules agree with each other and say what really happens.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |

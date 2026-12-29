# Bug Report: Task 376 - the task 345 history claim in qa-fix is false

**Task**: [Link](./task.376.qa-fix-fixes-in-the-safe-direction.md)
**Bug ID**: TASK-376-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-29

## Description
`skills/qa-fix/SKILL.md:887` says three cycles on task 345 tightened a patch-id marker.

## Steps to Reproduce
`git log -1 --format=%B` on `3358f5b71`, `7b5f4c1b5` and `167ba187f`.

## Expected Behavior
The example matches the commits.

## Actual Behavior
Cycle 1 loosened the marker, cycle 2 restored it, cycle 3 stopped certifying.

## Impact
The rule's worked example is wrong.

## Recommendation
Restate it as the commits show. In the same paragraph, narrow "each fix turned a stale case
current" for task 323: gate 2's QA-4 and QA-5 were wrongly-restrictive.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-29

**Root cause**: the task 323 and task 345 examples were written from memory, not from the commits and gates.

**Fix**: the paragraph in `skills/qa-fix/SKILL.md` now says three of four task 323 fixes produced the next finding (two reading stale as current), and that task 345 loosened, restored, then stopped certifying.

**Testing**: prose history; checked against the three commits and task 323 gates 2 to 5.

### Iteration 2

**Date**: 2026-12-29

**Root cause**: the task 323 count left out the low findings without saying so.

**Fix**: the sentence now says each of the first four fixes was followed by further findings, and that a stale record read as current after the second, third and fourth.

**Testing**: checked against task 323 gates 2 to 5; no test holds a history example.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-29 | New | qa-task | Found in QA cycle 1 |
| 2026-12-29 | In Progress | qa-fix | Investigation started |
| 2026-12-29 | Ready for QA | qa-fix | Fix implemented |
| 2026-12-29 | Reopened | qa-task | Not fixed by task.376.qa.2.qa-fix-fixes-in-the-safe-direction.md: the task 323 count is still loose |
| 2026-12-29 | In Progress | qa-fix | Investigation started |
| 2026-12-29 | Ready for QA | qa-fix | Fix implemented |
| 2026-12-29 | Closed | qa-task | Verified by task.376.qa.3.qa-fix-fixes-in-the-safe-direction.md |

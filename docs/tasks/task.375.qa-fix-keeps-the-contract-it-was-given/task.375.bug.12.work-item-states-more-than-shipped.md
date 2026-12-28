# Bug Report: Task 375 - The work item states more than shipped

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-12
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (diff code review, then a full audit)
**Date Found**: 2026-12-28

## Description

The work item still states some promises wider than the shipped skill and scripts keep. The
frontmatter description is one of them.

## Steps to Reproduce

Read the frontmatter description beside `skills/qa-fix/SKILL.md` Step 2a and
`shared/resources/run-with-untracked-visible.sh`.

## Expected Behavior

The work item says no more than what shipped, or says plainly that it records the plan.

## Actual Behavior

It says a claim is narrowed everywhere it is stated, and that artifacts are never left staged.

## Impact

A reader of the document or its tracker card is told more than the skill does. No behaviour changes.

## Recommendation

The owner decides. The audit entries are in QA report 6.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-28

**Root Cause**: each review pass corrected the sentences it named and did not read the rest of the
document.

**Fix Description**: the owner approved "Fix every sentence that overstates what shipped (not the
success criteria), and add a line saying the skill and scripts win where the document differs", and
separately approved criterion 9. The audit's entries are applied, with the line at the top of the
Overview. The Next Steps list, which claims nothing about the change, is left.

**Files Modified**: the work item and `CHANGELOG.md`.

**Testing**: a second read-only audit of the edited document.

### Iteration 2

**Date**: 2026-12-28

**Root Cause**: iteration 1 worked from the audits' lists and did not search for fragments of the
old promise, so line 100 was missed.

**Fix Description**: a phrase search of the work item and `CHANGELOG.md` corrected lines 100, 148,
190 and 243. A full read-only audit then found more that the search had missed; those are corrected
too (criterion text is unchanged).

**Files Modified**: the work item.

**Testing**: the search, and the next QA gate.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-28 | New          | QA         | Filed by gate 6 |
| 2026-12-28 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-28 | Reopened | qa-task | Not fixed by task.375.qa.7.qa-fix-keeps-the-contract-it-was-given.md (partial) |
| 2026-12-28 | Ready for QA | qa-fix | Fix implemented (iteration 2) |
| 2026-12-28 | Closed | qa-task | Verified by task.375.qa.8.qa-fix-keeps-the-contract-it-was-given.md |

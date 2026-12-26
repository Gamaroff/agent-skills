# Bug Report: Task 374 - A criteria section with no readable entry is skipped as graded

**Task**: [Link](./task.374.qa-grades-every-criterion-like-finalise.md)
**Bug ID**: TASK-374-BUG-3
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`qa-read-back.js` returns early both for a document with no criteria section and for one whose section
parses to zero entries, then reports "every criterion is graded".

## Steps to Reproduce

`readCriteriaEntries` over task 308's document returns `[]`: its criteria are plain `-` bullets.
It is the one such document among tasks 250 and later.

## Expected Behavior

A criteria section with content and no readable entry is reported, not passed.

## Actual Behavior

Grading is skipped and the success line claims it happened.

## Impact

A document can pass QA with no grade at all.

## Recommendation

Report a problem (or could-not-look) when the section has content but yields no entry.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-26

**Root Cause**: One early return served both no criteria section and a section with no readable entry.

**Fix Description**: A section with text and no numbered or checkbox entry is a read-back problem. An empty section still passes.

**Files Modified**: `shared/resources/qa-read-back.js`

**Testing**: a criteria section with text and no readable entry halts; an empty one does not

### Iteration 2

**Date**: 2026-12-26

**Root Cause**: The check listed line kinds that count as nothing, and headings were on the list.

**Fix Description**: Only closed comments, horizontal rules and blank lines count as nothing. Both patterns are linear.

**Files Modified**: `shared/resources/qa-read-back.js`

**Testing**: a criteria section with text and no readable entry halts (bullets and headings); an unclosed comment hides nothing, and the check stays linear.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-26 | New          | QA         | Filed by gate 1 |
| 2026-12-26 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-26 | Reopened     | QA         | Criteria written only as headings are still skipped (gate 2 CR-1) |
| 2026-12-26 | Ready for QA | qa-fix     | Iteration 2 |
| 2026-12-26 | Closed | qa-task | Verified by gate 3 |

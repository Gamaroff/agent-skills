# Bug Report: Task 373 - The split's ordering note is outside Allowed writes

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

The registry line added to Allowed writes in QA cycle 1 permits the row and the counter. § 1.2 also
requires a note under `## Notes` in the same file for every split.

## Steps to Reproduce

Read the Allowed writes list, then § 1.2 "The obligation a split creates".

## Expected Behavior

The list permits every registry edit the skill instructs.

## Actual Behavior

The note is forbidden by the closed list.

## Impact

A split cannot follow both rules.

## Recommendation

Cite the registry edits § 1 and § 1.2 describe instead of naming two of them.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: the list named two registry edits instead of citing the sections that define them.

**Fix**: the entry cites the edits § 1 and § 1.2 describe.

**Testing**: create-task suites pass. No test holds the wording.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 2 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.3 (cycle 3) |

# Bug Report: Task 373 - Seed step 3 still puts every selected id in the id slot when the run is split

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-4
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`skills/create-task/SKILL.md` step 2b runs step 3 once per `{ TASK_ID, OBS_IDS }` pair. Step 3 says to
put "the selected ids" in `{observation-ids}`, which is every entry.

## Steps to Reproduce

Read step 2b, then step 3, for a run split into two tasks.

## Expected Behavior

Step 3 puts the pair's ids in the slot; all selected ids only for one destination.

## Actual Behavior

Followed literally, the first run parks every entry on the first task (the obs #241 failure).

## Impact

Entries parked on the wrong task.

## Recommendation

Name both of the pair's values at step 3.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: the cycle 1 fix named the pair's task number and left the id sentence as it was.

**Fix**: step 3 fills both slots for one destination at a time, from the pair in a split.

**Testing**: create-task suites pass. No test holds the wording.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 2 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.3 (cycle 3) |

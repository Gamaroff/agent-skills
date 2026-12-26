# Bug Report: Task 373 - The seed step still takes the next task number when an existing task is amended

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`skills/create-task/SKILL.md` § 1.1 step 2a says an entry whose match the author chooses to amend is
seeded with that existing task: "it keeps its number, gets no new registry row, and step 3 seeds them
with it". Step 3 still says to read the registry's **Next Available Task Number** and put it in
`{next-task-number}`. The two instructions give different numbers for the same slot.

Two follow-on gaps sit beside it: step 2b and § 1.2 "Pre-allocate the range" reserve one number and one
registry row per destination, although an amended destination needs neither.

## Steps to Reproduce

1. Read § 1.1 step 2a and then step 3.
2. Take the amend path for one entry: step 2a names the existing task's number, step 3 names the next free one.

## Expected Behavior

Step 3 takes the destination task's number: the amended task's own number, the pair's `TASK_ID` from
step 2b, or the next available number only for a single new task. The reserved range and the appended
rows count new tasks only.

## Actual Behavior

Following step 3 as written parks the entry on a number that has no task, and that number is later given
to unrelated work. The task's rollback trigger "An entry parked on the wrong task" covers this.

## Impact

Observations parked on the wrong task are closed or kept by unrelated work.

## Recommendation

Restate step 3's first two sentences to take the destination task's number, and say "new tasks" in
step 2b and § 1.2 step 1 and step 3. The seed block itself stays unchanged.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: the amend path was added at step 2a without re-reading step 3, which fills the slot.

**Fix**: `skills/create-task/SKILL.md` step 3 takes the destination task's number; step 2b and § 1.2
reserve numbers for new tasks only.

**Testing**: create-task suites pass. No test holds the wording: an agent applies it.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 1 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.3 (cycle 3) |

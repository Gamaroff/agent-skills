# Bug Report: Task 373 - The amend, supersede and scratch-file writes are outside the skill's closed Allowed writes list

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`skills/create-task/SKILL.md` § "Scope" lists **Allowed writes** as "the only filesystem changes this
skill may make", and forbids editing any file outside `docs/tasks/task.[ID].[name]/`. This change adds
writes the list does not permit:

- "Amend that task" edits another task's directory.
- "Supersede it" sets `status: superseded`, `superseded_by:` and a banner on another task.
- Both new blocks take their input from a scratch file under `.claude/state/`.

## Steps to Reproduce

1. Read the **Allowed writes** and **Forbidden during this skill** lists.
2. Read § 1 step 4 and § 1.1 step 2b.

## Expected Behavior

Every write the skill instructs is in the Allowed writes list.

## Actual Behavior

An agent that obeys the closed list cannot take the default choice (amend) or run either new block.

## Impact

The duplicate check's default choice, supersession and the seed split contradict the skill's own scope rule.

## Recommendation

Add the amended or superseded task's directory (only on the author's choice) and the two
`.claude/state/create-task-*` scratch files to Allowed writes, and carry the exception into the
Forbidden list's first item.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: the Allowed writes list was not updated with the new steps.

**Fix**: the list now names the amended or superseded task and the `.claude/state/` scratch files.
The registry row and the `--from-observation` status writes were missing from the list before this
task; they are added too. The Forbidden list's first item already excepts Allowed writes.

**Testing**: no test holds the list: an agent applies it.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 1 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.3 (cycle 3) |

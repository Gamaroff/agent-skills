# Bug Report: Task 373 - The default "Amend that task" choice has no route through the later steps

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

The duplicate check offers "Amend that task" as the default. Every later step of the skill assumes a
new document: status `planned`, a Change Log with exactly one `Initial draft` row, effort and tracker
questions, a registry row.

## Steps to Reproduce

Choose "Amend that task" at § 1 step 4 and follow the skill on.

## Expected Behavior

The skill says what an amend writes and what it skips.

## Actual Behavior

It does not.

## Impact

An agent may rewrite an existing task's status, Change Log or effort.

## Recommendation

State that an amend writes no new document, and list the few things it does write.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: the three choices were added without saying what each does to the rest of the skill.

**Fix**: § 1 step 4 lists an amend's writes, keeps status, priority and effort, and skips §§ 2 to 5
except the park. Supersede is applied after the new task's files exist, with the body status.

**Testing**: create-task suites pass. No test holds the wording.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 2 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.4 (cycle 4) |

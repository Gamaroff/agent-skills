# Bug Report: Task 375 - The work item states more than shipped

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-12
**Severity**: MEDIUM
**Priority**: P2
**Status**: New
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

## Status History

| Date       | Status | Changed By | Notes           |
| ---------- | ------ | ---------- | --------------- |
| 2026-12-28 | New    | QA         | Filed by gate 6 |

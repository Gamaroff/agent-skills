# Bug Report: Task 381 - A halt committed in two parts reads as the owner's change

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

The owner-decision resume check compares the working tree with the last commit that touched gate N. If the halt's files go in two commits, the later files read as the owner's change.

## Steps to Reproduce

In a temporary repository, commit gate N, then commit the QA report and document separately, and run the resume contract's refusal block with nothing else changed.

## Expected Behavior

`OWNER_CHANGE=unchanged`, so the resume is refused.

## Actual Behavior

`OWNER_CHANGE=changed`. With one commit the same files give `unchanged`.

## Impact

A resume with nothing changed re-runs the gate and spends a cycle.

## Recommendation

The halt step must require one commit for everything the cycle wrote.

## Developer Fix Cycle

### Iteration 1

**Root cause**: the halt step said to commit everything with the report, not in one commit.

**Fix**: the halt step now says one commit and why. The behaviour of a split commit is pinned by a
test, so a change to it is seen.

**Files modified**: `shared/resources/develop-pipeline-step-5-6-qa-loop.md`,
`evals/shared/tests/qa-owner-decision-wiring.test.mjs`.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Found in QA cycle 1 |
| 2026-12-30 | Ready for QA | qa-fix | Halt commits once |
| 2026-12-30 | Closed | qa-task | Verified in QA cycle 2 |

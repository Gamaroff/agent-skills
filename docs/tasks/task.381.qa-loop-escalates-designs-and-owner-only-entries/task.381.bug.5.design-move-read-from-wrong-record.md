# Bug Report: Task 381 - The 5b step names the wrong source for the owner's move

**Task**: [Link](./task.381.qa-loop-escalates-designs-and-owner-only-entries.md)
**Bug ID**: TASK-381-BUG-5
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

**Invoke qa-fix** says to take "the move and the alternative" from the `Design Decision Required` entry.

## Steps to Reproduce

Compare that sentence with the entry template in the halt step.

## Expected Behavior

The move comes from the printed `Design decision:` line; the mechanism and alternative from the entry.

## Actual Behavior

The entry has no move, only `Recommended`.

## Impact

An owner's keep can be turned into the recommended replace.

## Developer Fix Cycle

### Iteration 1

**Root cause**: the sentence written in cycle 2 named one source for two facts.
**Fix**: the move comes from the logged line; a waive names only the entry gate `N` marks waived.
**Files**: the QA loop step doc.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | New | qa-task | Found in QA cycle 3 |
| 2026-12-30 | Ready for QA | qa-fix | Fixed |
| 2026-12-30 | Closed | qa-task | Verified in QA cycle 4 |

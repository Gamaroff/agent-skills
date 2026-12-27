# Bug Report: Task 375 - The Step 5a guard cannot be reached by the probe engine

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-7
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

Step 5a is a fenced block that refuses on repository state, so it is a boundary. It reads a git
repository, and the probe engine's `fence:` form cannot build one. No probe ran.

## Steps to Reproduce

Try to write cases for `fence:skills/qa-fix/SKILL.md#Step 5a: Criterion evidence shape`: case files
cannot make a commit, and `--fixture-setup` applies to `cli:` and `shell-argv:` only.

## Expected Behavior

The guard is probed (`probes_executed` above 0).

## Actual Behavior

`probes_executed: 0`. `/finalise`'s zero-guard fails the same record.

## Impact

Acceptance would halt at the DoD security step.

## Recommendation

Move the block's logic into a script under `shared/resources/` that the block calls, so the
`shell-argv:` form reaches it. BUG-9 style handling of a crashed engine (CR-9) fits the same change.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the guard's logic lived inside a fenced block that needs a repository.

**Fix Description**: it is now `shared/resources/criterion-evidence-shape.sh`, which the block calls.

**Files Modified**: `shared/resources/criterion-evidence-shape.sh`, `skills/qa-fix/SKILL.md`

**Testing**: the Step 5a cases run unchanged through the script; a crashed engine halts
(mutation-proven). The probe runs in QA cycle 2.

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |

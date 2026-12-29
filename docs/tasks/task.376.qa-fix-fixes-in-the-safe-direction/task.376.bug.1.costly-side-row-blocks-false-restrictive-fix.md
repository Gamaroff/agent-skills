# Bug Report: Task 376 - the costly-side row blocks a fix for a false-restrictive finding

**Task**: [Link](./task.376.qa-fix-fixes-in-the-safe-direction.md)
**Bug ID**: TASK-376-BUG-1
**Severity**: HIGH
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-29

## Description
`skills/qa-fix/SKILL.md:892` tells a fixer to list every input that gave the restrictive outcome
before the fix and assert that each still does after it.

## Steps to Reproduce
Take a finding that says an input is wrongly refused (or wrongly read as stale). Apply row 1.

## Expected Behavior
The fixer can make that input stop reading restrictive, and keeps every other restrictive input.

## Actual Behavior
Row 1 requires the named input to stay restrictive, so the finding cannot be closed.

## Impact
A qa-fix loop on a false-restrictive finding cannot satisfy the rule.

## Recommendation
Add a carve-out: the input the finding itself shows was wrongly restricted is excluded, with the
reason stated. Change the skill prose only; the task's criterion 1 wording stays.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-29

**Root cause**: row 1 had no exception, so the input a finding reports as wrongly restricted still had to read restrictive.

**Fix**: row 1 in `skills/qa-fix/SKILL.md` now excepts that input: name it, say why, assert its new outcome. The CHANGELOG entry says the same. Task criterion 1 is unchanged.

**Testing**: `tests/qa-fix-safe-direction.test.js` asserts the exception; it went red with the sentence removed.

## Status History

| Date | Status | Changed By | Notes |
| ---- | ------ | ---------- | ----- |
| 2026-12-29 | New | qa-task | Found in QA cycle 1 |
| 2026-12-29 | In Progress | qa-fix | Investigation started |
| 2026-12-29 | Ready for QA | qa-fix | Fix implemented |
| 2026-12-29 | Closed | qa-task | Verified by task.376.qa.2.qa-fix-fixes-in-the-safe-direction.md |

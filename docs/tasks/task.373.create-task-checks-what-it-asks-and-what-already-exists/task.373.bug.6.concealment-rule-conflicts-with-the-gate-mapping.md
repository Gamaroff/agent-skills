# Bug Report: Task 373 - qa-task's concealment rule conflicts with its own gate mapping

**Task**: [Link](./task.373.create-task-checks-what-it-asks-and-what-already-exists.md)
**Bug ID**: TASK-373-BUG-6
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-26

## Description

`skills/qa-task/SKILL.md` Step 9 keeps a concealment finding out of the gate verdict. Step 3b promotes
a high-confidence or reproduced code-review bug into `top_issues[]` (step 5d), and neither mentions the
exception.

## Steps to Reproduce

Reproduce a concealment finding against a stated honest-mistakes guard, then apply Step 3b.

## Expected Behavior

One stated precedence.

## Actual Behavior

One rule gates it and the other excludes it.

## Impact

The guard's QA loop still has no finish line (obs #215).

## Recommendation

State the precedence once at the Step 3b gate mapping and have Step 9 cite it. Leave the sandbox-escape
rule as it is: an escape is a defect whatever the guard's threat.

## Developer Fix Cycle

### Iteration 1 — 2026-12-26

**Root cause**: the rule was added at Step 9 only, after the steps that already decide the gate.

**Fix**: Step 3b's gate mapping states that Step 9's stated-threat rule takes precedence.

**Testing**: `validate` passes for qa-task. No test holds the wording.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-26 | Ready for QA | qa-fix | Fixed in QA cycle 2 |
| 2026-12-26 | Closed | qa-task | Verified by task.373.qa.3 (cycle 3) |

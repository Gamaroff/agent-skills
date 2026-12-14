# Bug Report: Task 365 - The population test passes a block that assigns `DOC_FILE` to itself

**Task**: [Link](./task.365.bug-27-and-task-360-follow-ups.md)
**Bug ID**: TASK-365-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-1, reproduced by execution)
**Date Found**: 2026-12-14

## Description

`evals/shared/tests/finalise-bug-mode.test.mjs` finds every bash block in `finalise/SKILL.md` that reads `$DOC_FILE`, and counts a block as bound when any line matches `/^\s*DOC_FILE=/`. A line such as `DOC_FILE="$DOC_FILE"` matches. In a fresh shell that line binds nothing, so the block is still unbound, which is the defect the test exists to catch.

## Steps to Reproduce

1. In the `PRIOR_DOD` block of `skills/finalise/SKILL.md`, change `DOC_FILE="{the document path argument}"` to `DOC_FILE="$DOC_FILE"`.
2. Run `command node --test --test-name-pattern='every bash block in finalise/SKILL.md that reads' evals/shared/tests/finalise-bug-mode.test.mjs`.

## Expected Behavior

The population test fails: the block does not bind the path.

## Actual Behavior

The population test passes (`pass 1`, `fail 0`). Control: removing the `DOC_FILE=` line fails it, and so does the genuine block when its binding is removed. Only the two executed-block tests, which cover the two known blocks, would catch the self-assignment; a future third block would not be caught.

## Impact

The one guard written to stop a third unbound block accepts the commonest copy-paste form of one.

## Recommendation

Make the test require the `DOC_FILE=` line to come before the first read, to take a `{placeholder}` value (not `$DOC_FILE`), and to be followed by the `*'{'*` HALT guard. Mutation-prove it with the self-assignment above.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation (New → Ready for QA)

**Date**: 2026-12-14

**Root cause**: the population test's definition of "bound" was a line that starts with `DOC_FILE=`. That says a binding exists, not that it binds anything. A self-assignment is a binding by that definition and none in a fresh shell.

**Fix** (`evals/shared/tests/finalise-bug-mode.test.mjs`): a block now counts as bound only when its `DOC_FILE=` line takes a `{placeholder}` value (`/^\s*DOC_FILE=["']?\{/`) **and** comes before the first line that reads `$DOC_FILE`. Both halves are needed: a binding after the read is too late. Also: `blockAround` now fails when its needle occurs twice, so a duplicated needle cannot silently test the wrong block (CR-3).

**Mutation proof**: with the `PRIOR_DOD` block's binding changed to `DOC_FILE="$DOC_FILE"`, the population test and both executed `PRIOR_DOD` tests went red (3 failed, 108 passed). Restored, 111 pass.

**Left out, and why:** the recommendation also asked the test to require the `*'{'*` HALT guard. That guard is held already by the executed tests, which feed each block a placeholder and an empty value and assert the HALT. A second, text-level check would assert a string, not behaviour.

**Verification for QA**: change the binding as in Steps to Reproduce and run the same command. Expected: the population test fails.

## Status History

| Date       | Status       | Changed By | Notes                                      |
| ---------- | ------------ | ---------- | ------------------------------------------ |
| 2026-12-14 | New          | qa-task    | Filed from QA cycle 1 (CR-1)               |
| 2026-12-14 | Ready for QA | qa-fix     | Population test now requires a placeholder binding before the first read |
| 2026-12-14 | Closed | qa-task | Verified by task.365.qa.2.bug-27-and-task-360-follow-ups.md |

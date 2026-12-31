# Bug Report: Task 375 - The substituted gate command loses its own quotes

**Task**: [Link](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Bug ID**: TASK-375-BUG-2
**Severity**: MEDIUM
**Priority**: P1
**Status**: Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-27

## Description

The Step 4 wrapper block substitutes `{gate-command}` inside double quotes. A gate that holds quotes
or `$` is changed before it runs. The brace guard also refuses a gate that holds `{}`.

## Steps to Reproduce

Substitute `printf '%s\n' "tests/**/*.test.js"` for `{gate-command}` and run the block.

## Expected Behavior

The gate runs as written, and the glob stays quoted.

## Actual Behavior

The glob expands to one file and a deeper test is skipped. The control, typed directly, keeps the
pattern.

## Impact

A project gate can run fewer tests and still exit 0.

## Recommendation

Read the command from a single-quoted heredoc, as the block above already does for `CHANGED_PATHS`,
and guard on the literal placeholder names only.

## Developer Fix Cycle

### Iteration 1

**Date**: 2026-12-27

**Root Cause**: the command was substituted inside double quotes.

**Fix Description**: it is read from a single-quoted heredoc; only the literal placeholders are refused.

**Files Modified**: `skills/qa-fix/SKILL.md`

**Testing**: quotes, braces and `$` reach the gate (mutation-proven).

## Status History

| Date       | Status       | Changed By | Notes           |
| ---------- | ------------ | ---------- | --------------- |
| 2026-12-27 | New          | QA         | Filed by gate 1 |
| 2026-12-27 | Ready for QA | qa-fix     | Fix implemented |
| 2026-12-27 | Closed | qa-task | Verified by task.375.qa.2.qa-fix-keeps-the-contract-it-was-given.md |
